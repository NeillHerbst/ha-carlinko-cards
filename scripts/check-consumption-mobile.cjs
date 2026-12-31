// Chromium layout regression and optional same-fixture release review captures.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { chromium } = require('playwright');

const output = process.env.CONSUMPTION_SCREENSHOTS;
const baseline = process.env.CONSUMPTION_BASELINE;
const tag = 'carlinko-trip-consumption-card';
const widths = [280, 320, 360, 390, 430, 500, 680];
const counts = [1, 3, 5, 7, 10, 20, 30];

async function setup(browser, bundle) {
  const page = await browser.newPage({
    viewport: { width: 720, height: 840 }, isMobile: true, hasTouch: true,
    deviceScaleFactor: 2, timezoneId: 'UTC',
  });
  await page.setContent(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      body{margin:0;background:#17191c;font:14px system-ui;color-scheme:dark}
      main{width:320px;margin:12px auto;--card-background-color:#202225;--primary-text-color:#eff0f3;
        --secondary-text-color:#b6bbc4;--divider-color:#393d43;--secondary-background-color:#292c31;--primary-color:#6dbdf6}
      main.light{color-scheme:light;--card-background-color:#fff;--primary-text-color:#151719;
        --secondary-text-color:#4b5059;--divider-color:#d6d8dc;--secondary-background-color:#eff1f4}
    </style><main></main>`);
  await page.addScriptTag({ path: bundle });
  await page.evaluate(tag => {
    const card = window.card = document.createElement(tag);
    card.setConfig({ recent_trip_count: 5 });
    document.querySelector('main').append(card);
    card._hass = { config: { time_zone: 'UTC' }, locale: { language: 'en-GB' } };
    const fixtures = [false, true].map(long => ({
      computed: { trips: Array.from({ length: 30 }, (_, index) => {
        const distance = long ? 1329.8 + index * 51.25 : [14.3, 61.2, 22.8, 91.4, 48.6][index % 5];
        const consumption = 13 + (index * 17 % 51) / 10;
        return {
          start: Date.UTC(2026, 8, index + 1, 9, 30), distance, consumption,
          active: false, energy: consumption * distance / 100, duration: 2400, avg_speed: 59,
        };
      }) },
    }));
    // Inject completed trips at the presentation boundary. The existing graph
    // suite separately exercises actual reconstruction and Recorder requests.
    window.renderFixture = ({ width, count, language, units, dark, long, direction = 'ltr' }) => {
      const main = document.querySelector('main');
      main.style.width = width + 'px';
      main.dir = direction;
      main.classList.toggle('light', !dark);
      card.config = { ...card.config, recent_trip_count: count, units, display: { bar_value_labels: true } };
      card._hass.locale.language = language;
      card.result = fixtures[Number(long)];
      card.render();
    };
  }, tag);
  return page;
}

async function screenshot(browser, bundle, label) {
  const page = await setup(browser, bundle);
  try {
    await page.setViewportSize({ width: 344, height: 620 });
    await page.evaluate(() => window.renderFixture({
      width: 320, count: 5, language: 'en-GB', units: 'metric', dark: true, long: false,
    }));
    const chart = page.locator('.chart-scroll');
    const { viewportWidth, scrollWidth } = await chart.evaluate(el => ({
      viewportWidth: el.clientWidth, scrollWidth: el.scrollWidth,
    }));
    const overflow = scrollWidth - viewportWidth;
    const fifth = page.locator('.consumption-bar').last();
    const plotBounds = await chart.boundingBox();
    const finalBar = await fifth.boundingBox();
    if (label === 'before') {
      assert.ok(overflow > 0 && finalBar.x + finalBar.width > plotBounds.x + plotBounds.width,
        'baseline should reproduce clipped fifth bar');
    } else {
      assert.equal(overflow, 0);
      assert.ok(finalBar.x + finalBar.width <= plotBounds.x + plotBounds.width);
    }
    const cardBounds = await page.locator('ha-card').boundingBox();
    const height = 402;
    assert.ok(cardBounds.height <= height);
    await page.screenshot({ path: output + '/trip-consumption-mobile-' + label + '.png',
      clip: { ...cardBounds, height }, animations: 'disabled' });
    console.log(`320 px ${label}: chart viewport ${viewportWidth} px, scroll width ${scrollWidth} px`);
  } finally {
    await page.close();
  }
}

async function checkMatrix(page) {
  return page.evaluate(({ widths, counts }) => {
    const root = window.card.shadowRoot;
    const scroll = root.querySelector('.chart-scroll');
    const check = (condition, message) => { if (!condition) throw Error(message); };
    const epsilon = 1;
    let cases = 0;
    for (const width of widths) for (const count of counts) {
      for (const language of ['en-GB', 'de-DE', 'ar-EG', 'ja-JP']) for (const units of ['metric', 'imperial']) {
        const directions = language === 'ar-EG' ? ['ltr', 'rtl'] : ['ltr'];
        for (const dark of [true, false]) for (const direction of directions) {
          const label = [width, count, language, units, dark ? 'dark' : 'light', direction].join('/');
          window.renderFixture({ width, count, language, units, dark, direction, long: language !== 'en-GB' });
          scroll.scrollLeft = 0;
          const svg = root.querySelector('.consumption-chart');
          const bars = [...svg.querySelectorAll('.trip-bar')];
          const dates = [...svg.querySelectorAll('.trip-date-label')];
          const distances = [...svg.querySelectorAll('.trip-distance-label')];
          const values = [...svg.querySelectorAll('.bar-value')];
          const ticks = [...svg.querySelectorAll('.chart-axis')];
          const axisTitle = svg.querySelector(':scope > .axis-label');
          const reference = svg.querySelector('.average-line');
          const plot = svg.viewBox.baseVal;
          const overflowing = scroll.scrollWidth > scroll.clientWidth;
          const hint = root.querySelector('.chart-scroll-hint');
          check(bars.length === count && svg.querySelectorAll('.consumption-bar').length === count, label+' missing bar');
          check(dates.length && dates.length === distances.length, label+' inconsistent label density');
          check(ticks.length === 5 && axisTitle.textContent.includes(units === 'imperial' ? 'mi' : 'km'), label+' axis');
          const viewport = scroll.getBoundingClientRect();
          for (const node of [...ticks, axisTitle]) {
            const rect = node.getBoundingClientRect();
            check(rect.left >= viewport.left-epsilon && rect.right <= viewport.right+epsilon, label+' axis not visible');
          }
          check(reference.getBBox().width > 0, label+' average line');
          check(overflowing === !hint.hidden, label+' overflow hint');
          check(root.querySelectorAll('.metric-tile').length === 3, label+' summary layout');
          check(!svg.querySelector('[aria-pressed="true"]'), label+' default selection');
          if (count <= 5) {
            check(!overflowing, label+' unexpected horizontal overflow');
            check(dates.length === count, label+' missing per-trip labels');
          }
          if (count <= 10) check(!overflowing, label+' avoidable horizontal overflow');
          if (count === 30) check(dates.length < count, label+' sparse labels expected');
          if (width === 680 && count <= 7) {
            check(dates.length === count && distances.every(node => /\.\d (km|mi)$/.test(node.textContent)), label+' full labels expected');
          }
          for (const series of [dates, distances, values]) {
            let lastRight = -Infinity;
            for (const node of series) {
              const box = node.getBBox();
              check(box.x >= lastRight-epsilon, label+' overlapping labels: '+node.textContent);
              lastRight = box.x+box.width;
            }
          }
          for (const node of [...svg.querySelectorAll('.bar-hit,.consumption-bar'), ...dates, ...distances, ...values, ...ticks, axisTitle, reference]) {
            const box = node.getBBox();
            check(box.x >= -epsilon && box.x+box.width <= plot.width+epsilon, label+' cropped within the SVG: '+node.textContent);
          }
          if (!overflowing) check(svg.getBoundingClientRect().right <= viewport.right+epsilon, label+' oversized SVG');
          else scroll.scrollLeft = scroll.scrollWidth;
          const last = bars.at(-1);
          for (const node of last.querySelectorAll('.consumption-bar,.trip-date-label,.trip-distance-label')) {
            const rect = node.getBoundingClientRect();
            check(rect.left >= viewport.left-epsilon && rect.right <= viewport.right+epsilon, label+' last trip not reachable');
          }
          cases++;
        }
      }
    }
    return cases;
  }, { widths, counts });
}

async function checkInteractions(page) {
  await page.clock.install();
  await page.setViewportSize({ width: 344, height: 720 });
  await page.evaluate(() => window.renderFixture({
    width: 320, count: 5, language: 'de-DE', units: 'imperial', dark: true, long: true,
  }));
  const svg = page.locator('.consumption-chart');
  const bar = page.locator('.trip-bar').last();
  await bar.locator('.bar-hit').tap();
  const selected = await bar.getAttribute('data-start');
  const tooltip = page.locator('.chart-tooltip');
  const details = await tooltip.innerText();
  assert.match(details, /2026.*\d+\.\d mi.*kWh\/100 mi/);
  assert.equal(await bar.getAttribute('aria-pressed'), 'true');
  await bar.focus();

  // Changing the layout alone must trigger the observer, without new data.
  const oldViewBox = await svg.getAttribute('viewBox');
  await page.clock.runFor(4000);
  await page.setViewportSize({ width: 720, height: 344 });
  await page.evaluate(() => { document.querySelector('main').style.width = '680px'; });
  await page.waitForFunction(old => window.card.shadowRoot.querySelector('.consumption-chart').getAttribute('viewBox') !== old, oldViewBox);
  assert.equal(await bar.getAttribute('data-start'), selected);
  assert.equal(await bar.getAttribute('aria-pressed'), 'true');
  assert.equal(await bar.evaluate(node => node.getRootNode().activeElement === node), true);
  assert.equal(await tooltip.innerText(), details);
  await page.clock.runFor(6100);
  assert.equal(await tooltip.isVisible(), false);
  assert.equal(await bar.getAttribute('aria-pressed'), 'false');
  await bar.press('ArrowLeft');
  const previous = page.locator('.trip-bar').nth(3);
  assert.equal(await previous.evaluate(node => node.getRootNode().activeElement === node), true);
  await previous.press('Enter');
  assert.equal(await previous.getAttribute('aria-pressed'), 'true');
  await previous.press('Escape');
  assert.equal(await tooltip.isVisible(), false);

  await page.setViewportSize({ width: 344, height: 720 });
  await page.evaluate(() => window.renderFixture({
    width: 320, count: 30, language: 'ar-EG', units: 'metric', dark: false, long: true, direction: 'rtl',
  }));
  const scroll = page.locator('.chart-scroll');
  assert.equal(await page.locator('.chart-scroll-hint').isVisible(), true);
  await scroll.evaluate(el => { el.scrollLeft = el.scrollWidth; });
  await bar.locator('.bar-hit').tap();
  assert.equal(await bar.getAttribute('aria-pressed'), 'true');
  assert.match(await tooltip.innerText(), /2816\.1 km/);
}

(async () => {
  const bundle = 'dist/ha-carlinko-cards.js';
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' });
  try {
    const page = await setup(browser, bundle);
    const cases = await checkMatrix(page);
    await checkInteractions(page);
    console.log(`${cases} chart layouts passed, plus touch, keyboard, orientation and selection timeout checks`);
    if (output) {
      mkdirSync(output, { recursive: true });
      if (baseline) await screenshot(browser, baseline, 'before');
      await screenshot(browser, bundle, 'after');
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
