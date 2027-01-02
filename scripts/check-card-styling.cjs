// Run with Playwright and MDI_DIR. Pass a baseline bundle and output directory
// to also capture reproducible before/after screenshots of synthetic readings.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdirSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');
const { render } = require('./capture-docs.cjs');

const [baseline, output] = process.argv.slice(2);
const examples = [
  ['car', 'home', 'chery-car-card', '.tile', 0],
  ['condition', 'day', 'chery-condition-card', null, 0],
  ['trips', 'completed', 'chery-trips-card', '.grid .tile', 4],
  ['trip-analysis', 'completed', 'carlinko-trip-analysis-card', '.metric-tile', 4],
  ['trip-consumption', 'completed', 'carlinko-trip-consumption-card', '.metric-tile', 3],
];

async function ready(page, kind, variant, tag, options) {
  await render(page, kind, variant, options);
  const card = page.locator(tag);
  await card.locator('ha-card').waitFor();
  if (kind === 'trips') await card.locator('tbody tr').first().waitFor();
  if (kind.startsWith('trip-')) await card.locator('.metric-tile').first().waitFor();
  await card.evaluate(async el => {
    await Promise.all([...el.shadowRoot.querySelectorAll('img')].map(img => img.decode()));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  return card;
}

async function capture(card, name) {
  const png = await card.screenshot({animations:'disabled'});
  execFileSync('convert', ['png:-', '-quality', '90', join(output, name + '.webp')], { input: png });
}

async function verifyLayout(card, width, tileSelector, count) {
  const issues = await card.evaluate(async (el, { width, tileSelector, count }) => {
    const root = el.shadowRoot;
    const surface = root.querySelector('ha-card');
    el.parentElement.style.width = width + 'px';
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const failures = [];
    if (Math.abs(surface.getBoundingClientRect().width-width) > 1) failures.push('surface width');
    for (const node of root.querySelectorAll('ha-card,.title,.card-title,.tile,.metric-tile,.metric-label,.metric-unit,.metric-value,.tyre,.chip,th,td')) {
      if (node.clientWidth && node.scrollWidth > node.clientWidth + 1) failures.push('overflow: ' + node.className);
    }
    if (count) {
      const tiles = [...root.querySelectorAll(tileSelector)];
      if (tiles.length !== count || new Set(tiles.map(tile => tile.offsetTop)).size !== 1) failures.push('summary row');
    }
    const badge = root.querySelector('.st')?.getBoundingClientRect();
    const meter = root.querySelector('.mt')?.getBoundingClientRect();
    if (badge && meter && badge.bottom > meter.top && badge.right > meter.left) failures.push('overlapping badges');
    const image = root.querySelector('.vehicle-image');
    const hero = root.querySelector('.vehicle-artwork');
    if (image && hero && Math.abs(hero.clientWidth / hero.clientHeight - 1280 / 708) > .02) failures.push('artwork ratio');
    return failures;
  }, { width, tileSelector, count });
  assert.deepEqual(issues, [], `${card} at ${width}px`);
}

async function verifyOverrides(card, kind, dark) {
  const values = await card.evaluate(async el => {
    const root = el.shadowRoot;
    const css = selector => getComputedStyle(root.querySelector(selector));
    const fallback = [css('ha-card').backgroundColor, css('ha-card').color, css('ha-card').borderRadius];
    const theme = document.createElement('style');
    const shadowStyle = document.createElement('style');
    theme.textContent = `main {--carlinko-card-radius:25px;--carlinko-card-padding:19px;
      --carlinko-card-background:#324651;--carlinko-primary-text-color:#f1f2f3;
      --carlinko-secondary-text-color:#dae1ec;--carlinko-title-font-size:21px;
      --carlinko-tile-background:#40586b;--carlinko-tile-gap:10px;--carlinko-tile-radius:15px;
      --carlinko-value-font-size:18px;--carlinko-soc-color:#d9ac62;--carlinko-focus-color:#fe9;
      --carlinko-warning-color:#fba;--carlinko-speed-color:#7ce;--carlinko-chart-axis-color:#cde}
      chery-condition-card::part(tyre-front-left){letter-spacing:1px}`;
    shadowStyle.textContent = '.consumption-metric:first-child { --carlinko-value-font-size: 19px; background: #4b556b }';
    document.head.append(theme);
    root.append(shadowStyle);
    const artwork = root.querySelector('.hero');
    const surface = root.querySelector('ha-card');
    if (artwork) artwork.focus();
    const btn = root.querySelector('.history-refresh');
    if (btn) btn.focus();
    const results = { fallback,
      surface: css('ha-card').backgroundColor, text: css('ha-card').color,
      radius: css('ha-card').borderRadius, title: css('[part~="title"]').fontSize,
      pad: css('.scene,ha-card').paddingInlineStart, hasCardPart: surface.part.contains('card'),
      fullBleed: artwork ? artwork.clientWidth >= surface.clientWidth - 1 : null,
      focus: btn ? css('.history-refresh').outlineColor : artwork ? getComputedStyle(artwork, '::before').borderTopColor : null,
      tile: root.querySelector('.metric-tile') ? css('.metric-tile').backgroundColor : null,
      value: root.querySelector('.metric-value') ? css('.metric-value').fontSize : null,
      soc: root.querySelector('.bar i,.soc-line') ? (artwork ? css('.bar i').backgroundColor : css('.soc-line').stroke) : null,
      warning: root.querySelector('.vehicle-warning ha-icon') ? css('.vehicle-warning ha-icon').color : null,
      speed: root.querySelector('.speed-line') ? css('.speed-line').stroke : null,
      tyre: root.querySelector('.tyre-front-left') ? css('.tyre-front-left').letterSpacing : null,
      gap: root.querySelector('.tiles,.metrics-grid') ? css('.tiles,.metrics-grid').columnGap : null,
      chartAxis: root.querySelector('.axis-label') ? css('.axis-label').fill : null
    };
    theme.remove();
    shadowStyle.remove();
    return results;
  });
  assert.deepEqual(values.fallback, dark ? ['rgb(28, 28, 28)', 'rgb(238, 238, 238)', '20px'] :
    ['rgb(255, 255, 255)', 'rgb(32, 33, 36)', '20px']);
  assert.equal(values.hasCardPart, true);
  assert.equal(values.surface, 'rgb(50, 70, 81)');
  assert.equal(values.text, 'rgb(241, 242, 243)');
  assert.equal(values.radius, '25px');
  assert.equal(values.title, '21px');
  if (kind !== 'condition') {
    assert.equal(values.pad, '19px');
    assert.equal(values.focus, 'rgb(255, 238, 153)');
    assert.equal(values.gap, '10px');
    assert.equal(values.value, kind === 'car' ? '19px' : '18px');
    assert.equal(values.tile, kind === 'car' ? 'rgb(75, 85, 107)' : 'rgb(64, 88, 107)');
  }
  if (kind === 'car') {
    assert.equal(values.fullBleed, true);
    assert.equal(values.warning, 'rgb(255, 187, 170)');
  }
  if (kind === 'condition') assert.equal(values.tyre, '1px');
  if (kind === 'car' || kind === 'trip-analysis') assert.equal(values.soc, 'rgb(217, 172, 98)');
  if (kind === 'trip-analysis') assert.equal(values.speed, 'rgb(119, 204, 238)');
  if (kind.startsWith('trip-')) assert.equal(values.chartAxis, 'rgb(204, 221, 238)');
}

(async () => {
  if (output) mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport:{width:752,height:950}, deviceScaleFactor:2, timezoneId:'UTC' });
    page.on('pageerror', error => errors.push(error.message));
    for (const dark of [false, true]) {
      const theme = dark ? 'dark' : 'light';
      for (const [kind, variant, tag, tiles, count] of examples) {
        const card = await ready(page, kind, variant, tag, { dark });
        if (output) await capture(card, `${kind}-${theme}-after`);
        for (const width of [280,320,400,480,680]) await verifyLayout(card, width, tiles, count);
        await verifyLayout(card, 408, tiles, count);
        // A keyboard interaction before focus() makes focus-visible deterministic.
        await page.keyboard.press('Tab');
        await verifyOverrides(card, kind, dark);
        if (baseline && output) {
          const oldCard = await ready(page, kind, variant, tag, { dark, source: readFileSync(baseline, 'utf8') });
          await capture(oldCard, `${kind}-${theme}-before`);
        }
        await card.evaluate(el => {
          el.setConfig({ ...(el._c || el.config), show_title: true, name: 'A long dashboard heading about this family vehicle',
            labels:{ distance:'Distance travelled on the previous trip' } });
        });
        await verifyLayout(card, 280, tiles, count);
        await card.evaluate(el => el.setConfig({ ...(el._c || el.config), show_title: false }));
        assert.equal(await card.locator('.card-title').isVisible(), false);
        if (kind === 'car') {
          await card.evaluate(el => {
            const { name, show_title, ...defaults } = el._c;
            el.setConfig(defaults);
          });
          assert.equal(await card.locator('.card-title').count(), 0);
        }
      }
      for (const [kind, variant, tag] of [
        ['car','ac','chery-car-card'], ['condition','night','chery-condition-card'], ['condition','studio','chery-condition-card']
      ]) {
        const card = await ready(page, kind, variant, tag, { dark, width: 320 });
        for (const width of [280,320,400,480,680]) await verifyLayout(card, width);
        if (kind === 'car') {
          const animationName = () => card.locator('.bar i').evaluate(node => getComputedStyle(node).animationName);
          assert.equal(await animationName(), 'sh');
          await page.emulateMedia({ reducedMotion: 'reduce' });
          assert.equal(await animationName(), 'none');
          await page.emulateMedia({ reducedMotion: null });
        }
        if (output && dark) {
          await verifyLayout(card, 320);
          await capture(card, `${kind}-${variant}-narrow`);
        }
      }
    }
    if (output) {
      for (const [kind, variant, tag] of examples.slice(2)) {
        const card = await ready(page, kind, variant, tag, { width: 280 });
        await capture(card, `${kind}-mobile`);
        await verifyLayout(card, 680);
        if (kind === 'trip-analysis') {
          await page.addStyleTag({content:`main{--carlinko-card-radius:26px;--carlinko-card-padding:22px;
            --carlinko-tile-background:#294346;--carlinko-tile-gap:12px;--carlinko-speed-color:#7ce;
            --carlinko-soc-color:#e0bd83} carlinko-trip-analysis-card::part(metric-distance){background:#355455}`});
        }
        await capture(card, `${kind}-wide`);
      }
    }
    assert.deepEqual(errors, []);
    console.log('All five cards passed computed style, theme and container checks at 280–680px.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
