const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const output = process.env.TRIP_SELECTOR_SCREENSHOTS;
const baseline = process.env.TRIP_SELECTOR_BASELINE;

async function setup(browser, mobile, dark, bundle) {
  const width = mobile ? 360 : 500;
  const page = await browser.newPage({ viewport: { width, height: 550 }, deviceScaleFactor: 2,
    hasTouch: mobile, isMobile: mobile, timezoneId: 'UTC' });
  await page.setContent(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body{margin:0;font:14px system-ui;color-scheme:${dark?'dark':'light'};
      background:${dark?'#141619':'#f1f2f4'};--card-background-color:${dark?'#202225':'white'};
      --primary-text-color:${dark?'#eee':'#222'};--secondary-background-color:${dark?'#2c3035':'#e8edf2'};
      --secondary-text-color:${dark?'#bac2cd':'#48515b'};--primary-color:#2582b0}
      main{margin:12px} #outside{position:fixed;right:12px;bottom:12px}</style>
    <main></main><button id="outside">Outside</button>`);
  await page.addScriptTag({ path: bundle });
  await page.evaluate(() => {
    const card = window.card = document.createElement('carlinko-trip-analysis-card');
    document.querySelector('main').append(card);
    card.setConfig({ display: { speed_graph:false, battery_graph:false } });
    card._hass = { locale: { language:'en-GB' }, config: { time_zone:'UTC' } };
    window.loadTrips = count => {
      const trips = Array.from({length:count}, (_, i) => ({
        start: Date.UTC(2026,0,1,13,30)+i*10800000, duration:1200, distance:19.5, consumption:14.6, avg_speed:57,
      }));
      card.result = { computed:{trips}, history:{} };
      card.render();
    };
  });
  return page;
}

async function check(page, mobile, dark) {
  const trigger = page.locator('.trip-list-trigger'), menu = page.locator('.trip-list-menu');
  const older = page.locator('.previous-trip'), newer = page.locator('.next-trip');
  for (const count of [1,5,20,100]) {
    await page.evaluate(count => {
      window.card.resetSelection();
      window.loadTrips(count);
    }, count);
    const card = page.locator('ha-card');
    const height = (await card.boundingBox()).height;
    await trigger[mobile?'tap':'click']();
    await menu.waitFor({state:'visible'});
    await page.waitForFunction(()=>document.querySelector('carlinko-trip-analysis-card').shadowRoot.activeElement?.matches('.trip-list-option'));
    const options = menu.getByRole('option');
    assert.deepEqual(await options.evaluateAll(nodes=>nodes.map(node=>Number(node.dataset.index))),
      Array.from({length:count},(_,i)=>count-1-i));
    assert.equal(await options.first().getAttribute('aria-selected'),'true');
    assert.ok((await menu.boundingBox()).height<=280);
    assert.equal((await card.boundingBox()).height,height);
    if(count>7)assert.ok(await menu.evaluate(node=>node.scrollHeight>node.clientHeight));
    if(count===20&&output&&!dark){
      await page.locator('#outside').evaluate(node=>node.style.visibility='hidden');
      await page.screenshot({path:`${output}/trip-selector-${mobile?'mobile':'desktop-after'}.png`});
      await page.locator('#outside').evaluate(node=>node.style.visibility='');
    }

    if(mobile)await options.last().tap();
    else{
      await options.first().press('End');
      await options.last().press('Space');
    }
    await menu.waitFor({state:'hidden'});
    assert.equal(await trigger.evaluate(node=>node.getRootNode().activeElement===node),true);
    const selected=await page.evaluate(()=>window.card.activeStart);
    await page.evaluate(next=>window.loadTrips(next),count+1);
    if(count>1)assert.equal(await page.evaluate(()=>window.card.activeStart),selected);
    await trigger[mobile?'tap':'click']();
    await page.waitForFunction(()=>document.querySelector('carlinko-trip-analysis-card').shadowRoot.activeElement?.matches('.trip-list-option'));
    if(count>7)assert.ok(await menu.evaluate(node=>node.scrollTop>0),'selected oldest trip scrolled into view');
    if(mobile)await options.first().tap();
    else{
      await menu.locator(':focus').press('Home');
      await options.first().press('Enter');
    }
    await older[mobile?'tap':'click']();
    assert.equal(await page.evaluate(()=>window.card.index),count-1);
    await newer[mobile?'tap':'click']();
    await page.evaluate(next=>window.loadTrips(next),count+2);
    assert.equal(await page.evaluate(()=>window.card.index),count+1);
    await trigger[mobile?'tap':'click']();
    await page.waitForFunction(()=>document.querySelector('carlinko-trip-analysis-card').shadowRoot.activeElement?.matches('.trip-list-option'));
    await options.first().press('Escape');
    assert.equal(await trigger.evaluate(node=>node.getRootNode().activeElement===node),true);
    await trigger[mobile?'tap':'click']();
    await page.locator('#outside')[mobile?'tap':'click']();
    await menu.waitFor({state:'hidden'});
  }
  await page.locator('main').evaluate(node=>node.style.marginTop='410px');
  await trigger[mobile?'tap':'click']();
  assert.ok((await menu.boundingBox()).y < (await trigger.boundingBox()).y);
}

(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
  const bundle='dist/ha-carlinko-cards.js';
  try{
    for(const mobile of [false,true])for(const dark of [false,true]){
      const page=await setup(browser,mobile,dark,bundle);
      await check(page,mobile,dark);
      await page.close();
    }
    if(output&&baseline){
      const page=await setup(browser,false,false,baseline);
      await page.evaluate(()=>{
        window.loadTrips(20);
        const root=window.card.shadowRoot;
        const style=document.createElement('style');
        // Let Chromium paint its native picker in the page for headless capture.
        style.textContent='select,select::picker(select){appearance:base-select}';
        root.append(style);
        document.querySelector('#outside').style.visibility='hidden';
      });
      await page.locator('select').click();
      assert.ok(await page.locator('select').evaluate(node=>node.matches(':open')));
      await page.screenshot({path:`${output}/trip-selector-desktop-before.png`});
    }
    console.log('Trip selector passed with 1, 5, 20 and 100 trips in desktop and touch Chromium, light and dark.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
