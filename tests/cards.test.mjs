import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createContext, runInContext } from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const bundle = read('dist/ha-carlinko-cards.js');
const names = ['chery-car-card', 'chery-condition-card', 'chery-trips-card'];
function runtime() {
  const elements = new Map();
  const context = createContext({
    window: {}, module: { exports: {} },
    HTMLElement: class { attachShadow() { this.shadowRoot = { querySelector: () => null }; } },
    document: { createElement: tag => ({ tag }) },
    customElements: {
      get: key => elements.get(key),
      define(key, Constructor) {
        assert.equal(elements.has(key), false, key);
        elements.set(key, Constructor);
      }
    }
  });
  return { elements, context };
}
test('standalone legacy resources and repeated bundle loads register each card and editor once', () => {
  for (const legacyFirst of [false, true]) {
    const { elements, context } = runtime();
    if (legacyFirst) for (const name of names) runInContext(read('src/' + name + '.js'), context);
    runInContext(bundle, context);
    runInContext(bundle, context);
    assert.equal(elements.size, 6);
    assert.deepEqual(Array.from(context.window.customCards, row => row.type), names);
    for (const name of names) assert.equal(elements.get(name).getConfigElement().tag, name + '-editor');
  }
});
test('HACS manifest names the only distribution file and original embedded WebPs survive', () => {
  assert.deepEqual(JSON.parse(read('hacs.json')), { name: 'CarLinko Cards', filename: 'ha-carlinko-cards.js' });
  for (const [name, minimum] of [[names[0], 10], [names[1], 4]]) {
    const images = [...read('src/' + name + '.js').matchAll(/UklGR[A-Za-z0-9+/=]{100,}/g)];
    assert.ok(images.length >= minimum);
    for (const [encoded] of images) {
      const bytes = Buffer.from(encoded, 'base64');
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
      assert.equal(bytes.readUInt32LE(4) + 8, bytes.length);
      assert.ok(bundle.includes(encoded));
    }
  }
});
test('legacy Vehicle YAML, discovery, manual override, BLE and unavailable readings', () => {
  const { elements, context } = runtime();
  runInContext(bundle, context);
  const card = new (elements.get(names[0]))();
  card.draw = () => {};
  const entry = translation_key => ({ device_id: 'demo', platform: 'carlinko', translation_key });
  const hass = {
    entities: { 'sensor.soc': entry('soc'), 'binary_sensor.home': entry('at_home') },
    states: { 'sensor.soc': { state: '60' }, 'binary_sensor.home': { state: 'on' },
      'sensor.alt': { state: '10', attributes: { unit_of_measurement: 'mi' } } }
  };
  card.setConfig({ full_range_km: 200 });
  card.hass = hass;
  assert.equal(card.location(), 'home');
  assert.equal(card.n('battery'), 60);
  card.setConfig({ entities: { range: 'sensor.alt', battery: 'sensor.missing' } });
  assert.equal(card.n('battery'), null);
  assert.equal(card.read('range', 'distance'), 16.09344);
  hass.states['binary_sensor.home'].state = 'unavailable';
  card.hass = hass;
  assert.equal(card.location(), 'unknown');
});
test('Recorder reconstruction retains delayed odometer and flags unreliable speed', () => {
  const { context } = runtime();
  runInContext(bundle, context);
  const { cfg, findEntities, reconstruct, summaries, convert } = context.module.exports;
  const entities = { odometer: 'sensor.odo', speed: 'sensor.speed', soc: 'sensor.soc', ignition: 'binary_sensor.ready', charging: 'binary_sensor.charging' };
  const start = Date.UTC(2026, 0, 1);
  const history = {};
  const add = (key, unit, rows) => {
    history[entities[key]] = rows.map(([seconds, state]) =>
      ({ t: start + seconds * 1000, state: String(state), attributes: { unit_of_measurement: unit } }));
  };
  add('odometer', 'km', [[0, 100], [61, 101], [120, 102], [185, 104]]);
  add('speed', 'km/h', [[0, 0], [61, 20], [180, 0]]);
  add('soc', '%', [[0, 80], [185, 78]]);
  add('ignition', '', [[0, 'off'], [61.1, 'on'], [180, 'off']]);
  add('charging', '', [[0, 'off']]);
  assert.equal(findEntities({ entities }, {}).charging, entities.charging);
  assert.equal(cfg({ source: 'reconstruct', recent_trip_count: 40 }).source, undefined);
  assert.equal(cfg({ recent_trip_count: 40 }).recent_trip_count, 30);
  assert.equal(convert(10, 'mph', 'speed'), 16.09344);
  const data = reconstruct(history, entities, { battery_kwh: 40 }, start, start + 600000);
  assert.equal(data.trips.length, 1);
  const [trip] = data.trips;
  assert.equal(trip.distance, 4);
  assert.equal(trip.consumption, 20);
  assert.equal(trip.confidence.duration, 'reduced');
  assert.equal(trip.avg_speed, null);
  assert.equal(summaries({ trips: [trip, trip] }, 1).recent.length, 1);
});
test('Vehicle distinguishes active AC charging, connected idle and missing telemetry', () => {
  const { elements, context } = runtime();
  runInContext(bundle, context);
  const card = new (elements.get(names[0]))();
  card.setConfig({ show_image: false, entities: { battery: 'sensor.battery', charging: 'binary_sensor.charge', connector: 'sensor.connector' } });
  const states = { 'sensor.battery': { state: '60' }, 'binary_sensor.charge': { state: 'on' }, 'sensor.connector': { state: 'ac' } };
  card.hass = { states };
  assert.match(card.shadowRoot.innerHTML, /Charging · AC/);
  states['binary_sensor.charge'].state = 'off';
  card.hass = { states };
  assert.match(card.shadowRoot.innerHTML, /Plugged In · Not Charging/);
  states['binary_sensor.charge'].state = 'unavailable';
  card.hass = { states };
  assert.match(card.shadowRoot.innerHTML, /Plugged In · Charging Status Unknown/i);
});
test('paint helpers keep the custom colour and restore the previous preset', () => {
  for (const name of names.slice(0, 2)) {
    const { context } = runtime();
    const source = read('src/' + name + '.js');
    const hook = "  if(!customElements.get('" + name + "-editor'))";
    assert.ok(source.includes(hook));
    runInContext(source.replace(hook, "  globalThis.paint = { paintHex, clearPaint };\n" + hook), context);
    const { paintHex, clearPaint } = context.paint;
    const config = { vehicle_colour: 'custom', custom_colour: '#B32948', colour_preset: 'silver' };
    assert.equal(paintHex(config).toLowerCase(), '#b32948');
    const restored = clearPaint(config);
    assert.equal(restored.vehicle_colour, 'silver');
    assert.equal(restored.custom_colour, undefined);
    assert.equal(restored.colour_preset, undefined);
  }
});
