// Optional Chromium smoke test and documentation capture. Run from the repository root.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdirSync } = require('node:fs');
const { chromium } = require('playwright');

const output = process.env.TRIP_GRAPH_SCREENSHOTS;
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' });
  try {
    const page = await browser.newPage({ viewport:{width:456,height:820}, deviceScaleFactor:2, timezoneId:'UTC' });
    await page.clock.install();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setContent(`<style>
      body{margin:16px;background:#17191c;font:14px system-ui;color-scheme:dark}
      main{width:420px;--card-background-color:#202225;--primary-text-color:#eff0f3;--secondary-text-color:#b6bbc4;
      --divider-color:#393d43;--secondary-background-color:#292c31;--primary-color:#6dbdf6}
      main>*{display:block;margin-bottom:16px} main>*[hidden]{display:none}
    </style><main></main>`);
    await page.addScriptTag({ path:'dist/ha-carlinko-cards.js' });
    await page.evaluate(() => {
      let now = Date.UTC(2026,5,18,18);
      Date.now=()=>now;
      const keys=['odometer','speed','soc','ignition','charging'];
      const units={odometer:'km',speed:'km/h',soc:'%'};
      const labels={odometer:'Odometer',speed:'Vehicle speed',soc:'Traction battery SOC',ignition:'HV Ready',charging:'Active charging'};
      function vehicle(device,offset,tripCount){
        const states={},registry={},history={};
        for(const key of keys){
          const id=(units[key]?'sensor.':'binary_sensor.')+device+'_'+key;
          registry[id]={entity_id:id,device_id:device,platform:'carlinko',translation_key:key,name:labels[key]};
          states[id]={entity_id:id,state:'0',attributes:{friendly_name:labels[key],unit_of_measurement:units[key]}};
          history[key]=[];
        }
        const add=(key,time,state)=>history[key].push([time,String(state)]);
        let odo=2400+offset;
        for(let i=0;i<tripCount;i++){
          const time=now-(tripCount-i)*7*3600000;
          const distance=[14,22,17,27,16,24,20][i%7];
          const drop=[3,6,5,10,4,8,5][i%7];
          const soc=97-i%7*2;
          const put=(key,minute,value)=>add(key,time+minute*60000,value);
          put('ignition',-2,'off');put('charging',-2,device==='recovered'?'charging':'off');put('odometer',-2,odo);
          if(device==='recovered')put('charging',2,'off');
          put('speed',-2,0);put('soc',-2,soc);
          put('ignition',0,'on');put('speed',0,0);put('soc',0,soc);
          for(const [minute,speed] of [[1,18],[2,38],[3,51],[4,67],[5,72],[6,66],[7,55],[8,32],
            [9,0],[10,0],[11,28],[12,44],[13,73],[14,84],[15,78],[16,62],[17,35],
            [18,i===1?'unavailable':49],[19,54],[20,39],[21,21],[22,0]])put('speed',minute+(device==='e5'&&i===tripCount-1&&minute===22?150/60000:0),speed);
          for(const [minute,fraction] of [[2,.25],[5,.40],[8,.5],[12,.62],[15,.72],[18,.87],[20,.93],[22,1]]){
            put('odometer',minute,Number((odo+distance*fraction).toFixed(1)));
            put('soc',minute+(device==='e5'&&i===tripCount-1&&minute===22?100/60000:0),soc-Math.floor(drop*fraction));
          }
          if(i===1)put('soc',16,'unavailable');
          odo+=distance;
          put('ignition',22,'off');put('charging',26,'on');put('soc',32,96);put('charging',38,'off');
        }
        return {registry,states,historyByEntity:Object.fromEntries(Object.keys(registry).map((id,i)=>[id,history[keys[i]]]))};
      }
      const one=vehicle('e5',0,7),two=vehicle('other',500,2),recovered=vehicle('recovered',1000,1);
      const histories={...one.historyByEntity,...two.historyByEntity,...recovered.historyByEntity};
      const states={...one.states,...two.states,...recovered.states};
      const entities={...one.registry,...two.registry,...recovered.registry};
      window.requests=[];
      window.completeNewTrip=()=>{
        for(const [id,readings] of Object.entries(one.historyByEntity)){
          const key=keys.find(key=>id.endsWith('_'+key));
          const odo=Number(readings.at(-1)[1]);
          const rows={
            ignition:[[0,'on'],[12,'off']],charging:[[0,'off']],
            speed:[[0,0],[1,40],[5,52],[9,30],[12,0]],
            soc:[[0,90],[12,88]],odometer:[[0,odo],[5,odo+4],[12,odo+8]]
          };
          for(const [minute,value] of rows[key])readings.push([now+minute*60000,String(value)]);
        }
        now+=20*60000;
      };
      window.hass={
        connection:{},entities,states,devices:{e5:{id:'e5',name:'Family EV'},other:{id:'other',name:'City EV'}},
        config:{time_zone:'Africa/Johannesburg'},locale:{language:'en-GB'},themes:{darkMode:true},
        async callApi(method,url){
          const [path,query]=url.split('?');
          const params=new URLSearchParams(query);
          const ids=params.get('filter_entity_id').split(',');
          requests.push(ids);
          await Promise.resolve();
          const from=Date.parse(decodeURIComponent(path.split('/').at(-1))), end=Date.parse(params.get('end_time'));
          return ids.map(id=>{
            const rows=histories[id]||[];
            const baseline=rows.findLast(([time])=>time<from);
            const selected=rows.filter(([time])=>time>=from&&time<=end);
            if(baseline)selected.unshift(baseline);
            return selected.map(([time,state])=>({entity_id:id,state,last_changed:new Date(time).toISOString(),attributes:states[id].attributes}));
          });
        }
      };
      window.cardConfig={device:'e5',history_days:3,battery_kwh:56};
      window.attach=(tag,config=cardConfig)=>{
        const card=document.createElement(tag);
        card.setConfig(config);
        document.querySelector('main').append(card);
        card.hass=hass;
        return card;
      };
      window.analysis=attach('carlinko-trip-analysis-card');
      window.comparison=attach('carlinko-trip-consumption-card',{...cardConfig,recent_trip_count:5});
      window.legacy=attach('chery-trips-card');
      window.legacy.hidden=true;
    });

    const analysis = page.locator('carlinko-trip-analysis-card').first();
    const comparison = page.locator('carlinko-trip-consumption-card').first();
    await analysis.locator('.speed-line').waitFor({state:'attached'});
    await comparison.locator('.consumption-bar').first().waitFor({state:'attached'});
    assert.equal(await page.evaluate(()=>requests.length),1,'all three cards share one Recorder request');
    assert.equal(await analysis.locator('option').count(),7);
    assert.equal(await comparison.locator('.trip-bar').count(),5);
    assert.equal(await comparison.locator('.metric-label').last().innerText(),'Total Distance');
    assert.equal(await comparison.locator('.consumption-bar.unavailable').count(),0);
    const pressed=comparison.locator('.trip-bar[aria-pressed="true"]');
    const details=comparison.locator('.chart-tooltip');
    assert.equal(await pressed.count(),0);
    assert.equal(await details.isVisible(),false);
    assert.equal(await details.evaluate(node=>node.getBoundingClientRect().height),0);
    assert.equal(await comparison.locator('.weighted-average-legend').innerText(),'Weighted Average');
    await page.evaluate(()=>comparison.setConfig({...cardConfig,recent_trip_count:7}));
    assert.equal(await comparison.locator('.consumption-bar.unavailable').count(),1);
    assert.match(await analysis.locator('.soc-line').getAttribute('d'),/H.*V/);
    await analysis.locator('.speed-section').focus();
    await analysis.locator('.speed-section').press('End');
    assert.equal(await analysis.locator('.chart-tooltip').innerText(),'22:00 · Speed 0 km/h (+150 ms after end) · SOC 80% (+100 ms after end)');
    await analysis.locator('select').selectOption('1');
    assert.match(await analysis.locator('.speed-line').getAttribute('d'),/M.*M/);
    assert.match(await analysis.locator('.soc-line').getAttribute('d'),/M.*M/);
    await analysis.locator('select').selectOption('6');
    await analysis.locator('.previous-trip').click();
    assert.equal(await analysis.locator('select').inputValue(),'5');
    await analysis.locator('select').selectOption('0');
    assert.equal(await analysis.locator('.previous-trip').isDisabled(),true);
    await analysis.locator('select').selectOption('6');
    assert.equal(await analysis.locator('.next-trip').isDisabled(),true);

    await analysis.locator('.speed-section').focus();
    await analysis.locator('.speed-section').press('Home');
    await analysis.locator('.speed-section').press('ArrowRight');
    assert.equal(await analysis.locator('.chart-cursor[visibility="visible"]').count(),2);
    assert.match(await analysis.locator('.chart-tooltip').innerText(),/Speed.*SOC/);
    await page.evaluate(()=>{
      window.oldPath=analysis.shadowRoot.querySelector('.speed-line');
      window.oldSelect=analysis.shadowRoot.querySelector('select');
      analysis.hass={...hass,states:{...hass.states}};
    });
    assert.ok(await page.evaluate(()=>analysis.shadowRoot.activeElement===analysis.shadowRoot.querySelector('.speed-section')&&
      oldPath===analysis.shadowRoot.querySelector('.speed-line')&&oldSelect===analysis.shadowRoot.querySelector('select')));
    await analysis.locator('.speed-chart').dispatchEvent('pointerdown',{pointerType:'touch',clientX:140,clientY:320});
    assert.equal(await analysis.locator('.chart-tooltip').isVisible(),true);
    const firstBar=comparison.locator('.trip-bar').first();
    await firstBar.hover();
    await firstBar.focus();
    await firstBar.press('ArrowRight');
    assert.equal(await pressed.count(),0);
    const secondBar=comparison.locator('.trip-bar').nth(1);
    await secondBar.press('Enter');
    assert.equal(await secondBar.getAttribute('aria-pressed'),'true');
    assert.equal(await details.isVisible(),true);
    await page.clock.fastForward(6000);
    await firstBar.click();
    await page.clock.fastForward(5000);
    assert.equal(await firstBar.getAttribute('aria-pressed'),'true');
    await page.evaluate(()=>comparison.hass={...hass,states:{...hass.states}});
    await page.clock.fastForward(5100);
    assert.equal(await details.isVisible(),false);
    assert.ok(await firstBar.evaluate(node=>node.getRootNode().activeElement===node));
    await firstBar.click();
    await firstBar.click();
    assert.equal(await pressed.count(),0);
    await firstBar.press('Space');
    await firstBar.press('Escape');
    assert.equal(await details.isVisible(),false);
    await firstBar.click();
    await analysis.locator('.card-title').click();
    assert.equal(await pressed.count(),0);
    await analysis.locator('.speed-chart').evaluate(svg=>{
      const p=svg.createSVGPoint();
      p.x=42+408*330/1320;p.y=70;
      const position=p.matrixTransform(svg.getScreenCTM());
      svg.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse',clientX:position.x,clientY:position.y}));
    });
    assert.match(await analysis.locator('.chart-tooltip').innerText(),/5:30 · Speed 72 km\/h · SOC 83%/);
    const marker = analysis.locator('.speed-cursor-marker');
    assert.equal(await marker.getAttribute('visibility'),'visible');
    assert.equal(await marker.getAttribute('cx'),await analysis.locator('.soc-cursor-marker').getAttribute('cx'));
    assert.equal(await marker.getAttribute('cy'),'50.84');

    await page.evaluate(()=>{
      window.other=attach('carlinko-trip-analysis-card',{...cardConfig,device:'other',battery_kwh:undefined,units:'imperial'});
    });
    const other=page.locator('carlinko-trip-analysis-card').last();
    await other.locator('.speed-line').waitFor({state:'attached'});
    assert.equal(await other.locator('option').count(),2);
    assert.equal(await other.locator('.metric-value').nth(1).innerText(),'—');
    assert.match(await other.locator('.metrics-grid').innerText(),/mi/);
    await other.locator('.speed-section').focus();
    await other.locator('.speed-section').press('End');
    assert.match(await other.locator('.chart-tooltip').innerText(),/Speed 0 mph/);
    assert.equal(await other.locator('.speed-cursor-marker').getAttribute('cy'),'125');
    assert.equal(await page.evaluate(()=>requests.length),2);
    await page.evaluate(()=>{
      other.remove();
      window.empty=attach('carlinko-trip-analysis-card',{...cardConfig,entities:{odometer:'sensor.no_history'}});
    });
    await page.locator('carlinko-trip-analysis-card').last().locator('.empty-state').waitFor();
    await page.evaluate(()=>empty.remove());
    await page.evaluate(()=>{
      const callApi=hass.callApi;
      const slow={...hass,connection:{},callApi:(...args)=>new Promise(resolve=>{
        let finish=()=>resolve(callApi(...args));
        (window.pending ||= []).push(finish);
      })};
      window.stale=attach('carlinko-trip-analysis-card');
      stale.hass=slow;
      stale.setConfig({...cardConfig,device:'other'});
      pending.pop()();
    });
    const stale=page.locator('carlinko-trip-analysis-card').last();
    await stale.locator('option').nth(1).waitFor({state:'attached'});
    await page.evaluate(()=>{pending.shift()();});
    await page.waitForFunction(()=>stale.loading===false);
    assert.equal(await stale.locator('option').count(),2);
    await page.evaluate(()=>stale.remove());

    await page.evaluate(()=>comparison.setConfig({...cardConfig,recent_trip_count:7,
      labels:{total_distance:'Total recorded distance across all completed trips'}}));
    for(const width of [280,340,420,680]){
      for(const dark of [false,true]){
        await page.evaluate(({width,dark})=>{
          const main=document.querySelector('main');
          main.style.width=width+'px';
          main.style.setProperty('--card-background-color',dark?'#202225':'#fff');
          main.style.setProperty('--primary-text-color',dark?'#eff0f3':'#181a1e');
          main.style.setProperty('--secondary-text-color',dark?'#b6bbc4':'#4b5059');
          const bars=comparison.shadowRoot.querySelectorAll('.trip-bar');
          let lastRight=-Infinity;
          for(const bar of bars){
            const date=bar.querySelector('.trip-date-label')?.getBBox();
            const distance=bar.querySelector('.trip-distance-label')?.getBBox();
            if(!date&&!distance)continue;
            if(!date||!distance)throw Error('Incomplete comparison labels');
            if(date.y+date.height>distance.y)throw Error('Comparison date and distance overlap');
            const left=Math.min(date.x,distance.x);
            if(left<lastRight)throw Error('Adjacent comparison labels overlap');
            lastRight=Math.max(date.x+date.width,distance.x+distance.width);
          }
          for(const card of [analysis,comparison]){
            for(const tile of card.shadowRoot.querySelectorAll('.metric-tile')){
              if(tile.scrollWidth>tile.clientWidth+1)throw Error('Metric overflows at '+width);
            }
            const actual=card.shadowRoot.querySelector('ha-card');
            if(actual.scrollWidth>actual.clientWidth+1)throw Error('Card overflows at '+width);
          }
        },{width,dark});
      }
    }
    await page.evaluate(()=>{
      document.querySelector('main').style.width='420px';
      analysis.setConfig({...cardConfig,labels:{distance:'Journey Distance'},display:{duration:false}});
      analysis.style.setProperty('--carlinko-speed-color','#63ddcc');
      analysis.style.setProperty('--carlinko-tile-background','#253940');
      analysis.style.setProperty('--carlinko-soc-color','#dcc3f2');
    });
    assert.equal(await analysis.locator('.metric-tile').count(),3);
    assert.equal(await analysis.locator('.metric-label').first().innerText(),'Journey Distance');
    assert.equal(await analysis.locator('.speed-line').evaluate(node=>getComputedStyle(node).stroke),'rgb(99, 221, 204)');
    await page.evaluate(()=>{
      const style=document.createElement('style');
      style.id='test-card-mod';
      style.textContent='.metric-distance .metric-value { letter-spacing: 1px; }';
      analysis.shadowRoot.append(style);
      analysis.hass={...hass,states:{...hass.states}};
    });
    assert.equal(await analysis.locator('.metric-distance .metric-value').evaluate(node=>
      getComputedStyle(node).letterSpacing),'1px');
    assert.equal(await analysis.locator('.metric-duration').count(),0);
    assert.equal(await comparison.locator('.metric-total-distance').count(),1);
    assert.ok(await page.evaluate(()=>analysis.result.computed===comparison.result.computed&&
      analysis.result.computed===legacy._meta));
    await page.evaluate(()=>{
      analysis.setConfig({...cardConfig,show_title:false,display:{speed_graph:false,battery_graph:false}});
    });
    assert.equal(await analysis.locator('.card-title').isVisible(),false);
    assert.equal(await analysis.locator('.chart-tooltip').isVisible(),false);
    await page.evaluate(()=>analysis.setConfig(cardConfig));
    if(output){
      mkdirSync(output,{recursive:true});
      async function capture(card,name,height){
        const target=card.locator('ha-card');
        const bounds=await target.boundingBox();
        assert.ok(bounds.height<=height, name+' exceeds the capture canvas');
        await target.scrollIntoViewIfNeeded();
        const screenshot=await target.screenshot({animations:'disabled'});
        execFileSync('convert',['png:-','-background','#17191c','-gravity','north','-extent','840x'+height*2,'-quality','92',output+'/'+name+'.webp'],{input:screenshot});
      }
      await page.evaluate(()=>analysis.setConfig({...cardConfig,labels:{distance:'Journey Distance'},display:{duration:false}}));
      await capture(analysis,'trip-analysis-styled',660);
      await page.evaluate(()=>{
        for(const key of ['speed-color','tile-background','soc-color'])analysis.style.removeProperty('--carlinko-'+key);
        analysis.setConfig(cardConfig);
      });
      await capture(analysis,'trip-analysis',660);
      await analysis.locator('select').selectOption('1');
      await capture(analysis,'trip-analysis-unavailable',660);
      await analysis.locator('select').selectOption('6');
      await page.evaluate(()=>comparison.setConfig({...cardConfig,recent_trip_count:5,display:{bar_value_labels:true}}));
      await capture(comparison,'trip-consumption',420);
      await comparison.locator('.trip-bar').last().click();
      await capture(comparison,'trip-consumption-selected',460);
      await comparison.locator('.trip-bar').last().press('Escape');
    }
    const started=await page.evaluate(()=>analysis.activeStart);
    await page.evaluate(async()=>{completeNewTrip();await analysis.refresh(true);});
    assert.ok(await page.evaluate(started=>analysis.activeStart>started,started));
    await analysis.locator('select').selectOption('0');
    const older=await page.evaluate(()=>analysis.activeStart);
    await page.evaluate(async()=>{completeNewTrip();await analysis.refresh(true);});
    assert.equal(await page.evaluate(()=>analysis.activeStart),older);
    await page.evaluate(()=>analysis.setConfig({...cardConfig,history_days:1}));
    await page.waitForFunction(older=>analysis.activeStart>older&&analysis.selectedStart===null,older);
    await page.evaluate(()=>{
      const config={...cardConfig,device:'recovered'};
      window.recoveredCards=['carlinko-trip-analysis-card','carlinko-trip-consumption-card','chery-trips-card']
        .map(type=>attach(type,config));
    });
    await page.waitForFunction(()=>recoveredCards[0].result&&recoveredCards[1].result&&recoveredCards[2]._meta);
    assert.ok(await page.evaluate(()=>{
      const [analysis,comparison,legacy]=recoveredCards;
      const result=analysis.result.computed;
      const trip=result.trips[0];
      return result===comparison.result.computed&&result===legacy._meta&&result.trips.length===1&&
        trip.reliability.recovered&&trip.energy===null&&trip.confidence.duration==='reduced'&&
        analysis.shadowRoot.querySelectorAll('option').length===1&&
        analysis.shadowRoot.querySelector('.metric-consumption strong').textContent==='—'&&
        comparison.shadowRoot.querySelectorAll('.consumption-bar.unavailable').length===1;
    }));
    await page.evaluate(async()=>{await comparison.refresh(true);});
    assert.equal(await pressed.count(),0);
    assert.equal(await details.isVisible(),false);
    await comparison.locator('.trip-bar').first().click();
    await page.evaluate(()=>comparison.remove());
    assert.equal(await page.evaluate(()=>comparison.selectionTimer),null);
    assert.deepEqual(errors,[]);
    console.log('Trip graphs passed Recorder, navigation, input, focus, CSS and responsive Chromium checks');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode=1; });
