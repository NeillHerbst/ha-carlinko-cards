// Run with a baseline or candidate bundle path as the optional argument.
const { readFileSync } = require('node:fs');
const { chromium } = require('playwright');

const epoch = Date.parse('2026-12-28T12:00:00Z');
const entities = {
  battery: 'sensor.battery', last_reading: 'sensor.last_reading',
  pressure_front_left: 'sensor.tyre', range: 'sensor.range',
  door_front_left: 'binary_sensor.door', toggle: 'switch.preheat',
  charging: 'binary_sensor.charging', charge_remaining: 'sensor.remaining',
};
function fixture(now) {
  return {
    entities: {},
    states: {
      'sensor.battery': { state: '72' }, 'sensor.last_reading': { state: new Date(now).toISOString() },
      'sensor.range': { state: '220', attributes: { unit_of_measurement: 'km' } },
      'sensor.tyre': { state: '2.4', attributes: { unit_of_measurement: 'bar' } },
      'binary_sensor.door': { state: 'off' }, 'switch.preheat': { state: 'off' },
      'binary_sensor.charging': { state: 'off' },
      'sensor.remaining': { state: '90', attributes: { unit_of_measurement: 'min' } },
      'sun.sun': { state: 'above_horizon' },
    },
  };
}

async function addBundle(page, bundle) {
  await page.setContent('<style>body{font:14px Roboto,Arial,sans-serif;margin:8px} ha-card{display:block}</style>');
  await page.addScriptTag({ content: bundle });
}

async function measure() {
  const results = [];
  const bundle = readFileSync(process.argv[2] || 'dist/ha-carlinko-cards.js', 'utf8');
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' });
  try {
    for (const type of ['chery-condition-card', 'chery-car-card']) {
      for (const scenario of ['age', 'unrelated', 'sensor', 'unchanged-paint', 'rapid-paint']) {
        const page = await browser.newPage({ viewport: { width: 420, height: 800 } });
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Performance.enable');
        const rendererTaskMs = async () => {
          const { metrics } = await cdp.send('Performance.getMetrics');
          return 1000 * metrics.find(metric => metric.name === 'TaskDuration').value;
        };
        await page.clock.install({ time: epoch });
        await page.clock.pauseAt(epoch + 1000);
        await addBundle(page, bundle);
        await page.evaluate(({ type, hass, entities }) => {
          const state = window.renderCounters = { draws: 0, shadowWrites: 0, decodeCalls: 0, paintCalls: 0 };
          const card = document.createElement(type);
          const root = card.shadowRoot;
          const shadowHTML = Object.getOwnPropertyDescriptor(ShadowRoot.prototype, 'innerHTML');
          Object.defineProperty(root, 'innerHTML', {
            get: () => shadowHTML.get.call(root),
            set: html => { state.shadowWrites++; shadowHTML.set.call(root, html); },
          });
          const draw = card.draw.bind(card);
          card.draw = () => { state.draws++; draw(); };
          const decode = HTMLImageElement.prototype.decode;
          HTMLImageElement.prototype.decode = function(...args) { state.decodeCalls++; return decode.apply(this, args); };
          const put = CanvasRenderingContext2D.prototype.putImageData;
          CanvasRenderingContext2D.prototype.putImageData = function(...args) { state.paintCalls++; return put.apply(this, args); };
          const config = window.fixtureConfig = {
            entities, vehicle_model: 'jaecoo_j5_ev', vehicle_colour: 'custom', custom_colour: '#124477',
            show_diagnostics: true, stale_after_minutes: 0.5,
          };
          card.setConfig(config);
          card.hass = window.fixtureHass = hass;
          document.body.append(card);
        }, { type, hass: fixture(epoch + 1000), entities });
        // Do not count initial image loading. The fixture clock stays paused between updates.
        await page.waitForFunction(() => window.renderCounters.paintCalls >= 1, { polling: 50 });
        await page.waitForTimeout(100);
        await page.evaluate(() => {
          const card = document.querySelector('chery-car-card,chery-condition-card');
          const root = card.shadowRoot;
          const image = () => root.querySelector('.car,.hero canvas,.hero img');
          const diag = () => root.querySelector('.diag')?.textContent.trim();
          root.querySelector('.value,.hero')?.focus();
          window.snapshot = { image: image(), diag: diag(), imageChanges: 0, imageRemovals: 0, diagnosticChanges: 0 };
          new MutationObserver(records => {
            for (const { target, removedNodes } of records) {
              for (const node of removedNodes) {
                if (node instanceof HTMLElement && (
                  node.matches('.car') || (target.matches?.('.hero') && node.matches('img,canvas')) ||
                  node.querySelector('.car,.hero img,.hero canvas')
                )) window.snapshot.imageRemovals++;
              }
            }
          }).observe(root, { childList: true, subtree: true });
          window.sample = () => {
            const p = window.snapshot;
            if (image() !== p.image) p.imageChanges++;
            if (diag() !== p.diag) p.diagnosticChanges++;
            p.image = image();
            p.diag = diag();
          };
        });
        const baseline = await page.evaluate(() => ({ ...window.renderCounters }));
        const started = await rendererTaskMs();
        for (let i = 1; i <= (scenario === 'age' ? 60 : 20); i++) {
          if (scenario === 'age') await page.clock.runFor(1000);
          await page.evaluate(({ scenario, i }) => {
            const card = document.querySelector('chery-car-card,chery-condition-card');
            const original = window.fixtureHass;
            const key = card.localName === 'chery-car-card' ? 'sensor.battery' : 'sensor.tyre';
            if (scenario === 'unrelated' || scenario === 'sensor') {
              const entity = scenario === 'unrelated' ? 'sensor.unrelated' : key;
              card.hass = { ...original, states: { ...original.states, [entity]: {
                ...original.states[entity], state: String(entity === 'sensor.tyre' ? 2.2 + i / 10 : i + 60),
              } } };
            } else if (scenario !== 'age') {
              const delta = scenario === 'rapid-paint' ? {
                vehicle_model: ['chery_q_ev', 'jaecoo_j5_ev', 'omoda_e5'][i % 3],
                custom_colour: i % 2 ? '#551133' : '#224488',
              } : {};
              card.setConfig({ ...window.fixtureConfig, ...delta });
            }
            window.sample();
          }, { scenario, i });
        }
        await page.waitForTimeout(250);
        const measured = await page.evaluate(start => {
          window.sample();
          const root = document.querySelector('chery-car-card,chery-condition-card').shadowRoot;
          return {
            ...Object.fromEntries(Object.entries(window.renderCounters).map(([key, value]) => [key, value - start[key]])),
            imageChanges: window.snapshot.imageChanges, imageRemovals: window.snapshot.imageRemovals,
            diagnosticChanges: window.snapshot.diagnosticChanges,
            diagnostic: window.snapshot.diag, focus: Boolean(root.activeElement),
          };
        }, baseline);
        results.push({ type, scenario, ...measured, taskMs: Math.round(await rendererTaskMs() - started) });
        await page.close();
      }
    }
    console.table(results);
  } finally {
    await browser.close();
  }
}

module.exports = { addBundle, entities, epoch, fixture };
if (require.main === module) measure().catch(error => { console.error(error); process.exitCode = 1; });
