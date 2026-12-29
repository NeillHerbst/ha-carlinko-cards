import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createContext, runInContext } from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const bundle = read('dist/ha-carlinko-cards.js');
const packPrelude = bundle.split('\n// Card registrations\n')[0];
const withPacks = source => packPrelude + '\n' + source + '\n}';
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
test('individual card registrations and repeated bundle loads register each card and editor once', () => {
  for (const legacyFirst of [false, true]) {
    const { elements, context } = runtime();
    if (legacyFirst) for (const name of names) runInContext(withPacks(read('src/' + name + '.js')), context);
    runInContext(bundle, context);
    runInContext(bundle, context);
    assert.equal(elements.size, 6);
    assert.deepEqual(Array.from(context.window.customCards, row => row.type), names);
    for (const name of names) assert.equal(elements.get(name).getConfigElement().tag, name + '-editor');
  }
});
test('HACS manifest names the only distribution file and original embedded WebPs survive', () => {
  assert.deepEqual(JSON.parse(read('hacs.json')), { name: 'CarLinko Cards', filename: 'ha-carlinko-cards.js' });
  const images = [...read('src/vehicle-packs.js').matchAll(/UklGR[A-Za-z0-9+/=]{100,}/g)];
  assert.equal(images.length, 14);
  for (const [encoded] of images) {
    const bytes = Buffer.from(encoded, 'base64');
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
    assert.equal(bytes.readUInt32LE(4) + 8, bytes.length);
    assert.ok(bundle.includes(encoded));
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
    runInContext(withPacks(source.replace(hook, "  globalThis.paint = { paintHex, clearPaint };\n" + hook)), context);
    const { paintHex, clearPaint } = context.paint;
    const config = { vehicle_colour: 'custom', custom_colour: '#B32948', colour_preset: 'silver' };
    assert.equal(paintHex(config).toLowerCase(), '#b32948');
    const restored = clearPaint(config);
    assert.equal(restored.vehicle_colour, 'silver');
    assert.equal(restored.custom_colour, undefined);
    assert.equal(restored.colour_preset, undefined);
  }
});

function vehicleRegistry(...devices) {
  const entities = {}, states = {};
  for (const device_id of devices) {
    for (const translation_key of ['soc', 'range', 'pressure_front_left', 'speed', 'odometer']) {
      const id = 'sensor.' + device_id + '_' + translation_key;
      entities[id] = { device_id, platform: 'carlinko', translation_key };
      states[id] = { state: '65', attributes: {} };
    }
  }
  return { entities, states };
}

// Model the ha-form data contract. Exercise the real editor event handlers.
function editorFixture(name, config, hass) {
  const { elements, context } = runtime();
  context.queueMicrotask = queueMicrotask;
  context.CustomEvent = class { constructor(type, options) { Object.assign(this, options, { type }); } };
  runInContext(bundle, context);
  const editor = new (elements.get(name + '-editor'))();
  const events = [], controls = new Map();
  editor.isConnected = true;
  editor.dispatchEvent = event => events.push(event.detail.config);
  editor.renderConsumption = () => {};
  editor.loadWheel = () => {};
  editor.shadowRoot.querySelector = selector => {
    if (!controls.has(selector)) controls.set(selector, {
      style: {}, querySelector: editor.shadowRoot.querySelector,
      addEventListener(type, fn) { this[type] = fn; }
    });
    return controls.get(selector);
  };
  editor.shadowRoot.querySelectorAll = () => Array.from(
    editor.shadowRoot.innerHTML.matchAll(/<ha-form data-section="(\w+)"/g),
    ([, section]) => ({
      dataset: { section },
      addEventListener(type, fn) { this[type] = fn; }
    })
  );
  editor.setConfig(config);
  editor.hass = hass;
  const field = key => Object.values(editor._forms).find(f => f.schema.some(x => x.name === key));
  const edit = (key, value) => {
    const form = field(key);
    form['value-changed']({ stopPropagation() {}, detail: { value: { ...form.data, [key]: value } } });
  };
  return { editor, events, controls, field, edit };
}

const cases = [
  ['chery-car-card', 'battery', 'soc', 'Vehicle Overview', false],
  ['chery-condition-card', 'pressure_front_left', 'pressure_front_left', 'Vehicle Condition', true],
  ['chery-trips-card', 'soc', 'soc', 'Vehicle Trips', true]
];
for (const [name, key, suffix, title, visible] of cases) {
  const selector = 'entity_' + key;
  test(name + ' persists one vehicle once, keeps discovered values out of YAML and tracks availability', async () => {
    const hass = vehicleRegistry('one', 'disabled');
    for (const entry of Object.values(hass.entities)) if (entry.device_id === 'disabled') entry.disabled_by = 'user';
    const { editor, events, field, edit } = editorFixture(name, {}, hass);
    await Promise.resolve();
    assert.equal(events.length, 1);
    assert.equal(events[0].device, 'one');
    assert.equal(events[0].entities, undefined);
    const id = 'sensor.one_' + suffix;
    assert.equal(field(selector).data[selector], id);
    edit(selector, id);
    editor.setConfig(events[0]);
    hass.states[id].state = 'unavailable';
    editor.hass = hass;
    assert.match(field(selector).schema.find(x => x.name === selector).label, /Auto.*Unavailable/);
    editor.hass = vehicleRegistry('two');
    await Promise.resolve();
    assert.equal(field('device').data.device, 'one');
    assert.equal(field(selector).data[selector], undefined);
    assert.equal(events.length, 1);
  });

  test(name + ' requires a choice for multiple vehicles and restores discovery without losing settings', async () => {
    const config = { name: 'Custom', images: { default: '/local/demo.webp' }, consumption_tiles: [{ entity: 'sensor.week' }] };
    const hass = vehicleRegistry('one','two');
    const { field, edit, events, controls, editor } = editorFixture(name, config, hass);
    await Promise.resolve();
    assert.equal(events.length, 0);
    assert.equal(field(selector).data[selector], undefined);
    editor.setConfig({ ...config, device_id: 'one' });
    assert.equal(field('device').data.device, 'one');
    assert.equal(field(selector).data[selector], 'sensor.one_' + suffix);
    edit(selector, 'sensor.external');
    edit('device', 'two');
    assert.equal(events.at(-1).device_id, undefined);
    assert.equal(events.at(-1).entities[key], 'sensor.external');
    assert.match(field(selector).schema.find(x => x.name === selector).label, /Manual/);
    edit(selector, '');
    assert.equal(field(selector).data[selector], 'sensor.two_' + suffix);
    edit(selector, 'sensor.external');
    controls.get('[data-restore]').onclick();
    const saved = events.at(-1);
    assert.equal(saved.entities, undefined);
    assert.equal(saved.device, 'two');
    assert.equal(saved.name, 'Custom');
    assert.deepEqual(saved.images, config.images);
    assert.deepEqual(saved.consumption_tiles, config.consumption_tiles);
  });

  test(name + ' title defaults, saved visibility and escaped headings', () => {
    const hass = vehicleRegistry('one');
    const { field, edit, events, editor } = editorFixture(name, {device:'one'}, hass);
    assert.equal(field('show_title').data.show_title, visible);
    assert.equal(field('name').data.name, title);
    edit('name', '<b>Family EV</b>');
    edit('show_title', true);
    const { elements, context } = runtime();
    runInContext(bundle, context);
    const card = new (elements.get(name))();
    card.setConfig(events.at(-1));
    card.hass = hass;
    assert.match(card.shadowRoot.innerHTML, /&lt;b&gt;Family EV/);
    edit('show_title', false);
    editor.setConfig(events.at(-1));
    assert.equal(field('show_title').data.show_title, false);
    assert.equal(field('name').data.name, '<b>Family EV</b>');
    card.setConfig(events.at(-1));
    assert.doesNotMatch(card.shadowRoot.innerHTML, /class="title"/);
    if (name === names[2]) assert.match(card.shadowRoot.innerHTML, /Refresh history/);
  });
}

test('picker names and Vehicle Card external range, image priority and consumption labels', () => {
  const { elements, context } = runtime();
  runInContext(bundle, context);
  assert.deepEqual(Array.from(context.window.customCards, x => x.name),
    ['CarLinko Vehicle Card','CarLinko Vehicle Condition Card','CarLinko Trips Card']);
  const card = new (elements.get(names[0]))();
  const states = {
    'sensor.alt': { state:'183', attributes:{unit_of_measurement:'km'} },
    'sensor.soc': { state:'67' }, 'binary_sensor.charge': { state:'off' },
    'binary_sensor.home': { state:'on' }, 'sensor.week': { state:'12.34', attributes:{unit_of_measurement:'kWh/100km'} }
  };
  card.setConfig({ range_entity:'sensor.alt', images:{default:'/local/all.webp','car-day':'/local/home.webp'},
    entities:{battery:'sensor.soc',charging:'binary_sensor.charge',at_home:'binary_sensor.home'},
    consumption_tiles:[{entity:'sensor.week',name:'Seven days',decimals:1}] });
  card.hass = { states };
  assert.match(card.shadowRoot.innerHTML, /183<small>km/);
  assert.match(card.shadowRoot.innerHTML, /src="\/local\/home.webp"/);
  assert.match(card.shadowRoot.innerHTML, /Seven days 12.3 kWh/);
});

for (const name of names.slice(0, 2)) {
  test(name + ' keeps the wheel next to the selector and restores paint without resetting the editor', () => {
    const initial = { device:'one', vehicle_colour:'purple', show_title:false, background:'night' };
    const { editor, events, edit, field, controls } = editorFixture(name, initial, vehicleRegistry('one'));
    const appearance = field('vehicle_colour');
    assert.deepEqual(Array.from(appearance.schema, x => x.name), ['vehicle_colour']);
    assert.match(editor.shadowRoot.innerHTML, /data-section="appearance"><\/ha-form><div data-paint-picker hidden>/);
    assert.equal(editor._picker.hidden, true);
    edit('vehicle_colour','custom');
    assert.equal(editor._picker.hidden, false);
    const saved = events.at(-1);
    assert.equal(saved.colour_preset, 'purple');
    assert.match(saved.custom_colour, /^#[a-f0-9]{6}$/i);
    editor.setConfig({ ...saved });
    controls.get('button').click();
    assert.equal(events.at(-1).vehicle_colour, 'purple');
    assert.equal(events.at(-1).background, 'night');
    assert.equal(events.at(-1).show_title, false);
    assert.equal(editor._picker.hidden, true);
    assert.equal(field('vehicle_colour'), appearance);
  });
}

const model = 'jaecoo_j5_ev';
const j5Asset = scene => 'data:image/webp;base64,' +
  readFileSync(new URL('../assets/jaecoo-j5-ev/' + scene + '.webp', import.meta.url)).toString('base64');

test('side views keep operational state independent of the selected pack and its fallbacks', () => {
  const { elements, context } = runtime();
  runInContext(bundle, context);
  const Card = elements.get(names[0]);
  const chery = new Card(), j5 = new Card();
  const entities = {
    battery:'sensor.soc', at_home:'binary_sensor.home', speed:'sensor.speed',
    charging:'binary_sensor.charging', connector:'sensor.connector'
  };
  const hass = {states:{
    [entities.battery]:{state:'55'}, [entities.at_home]:{state:'on'},
    [entities.charging]:{state:'off'}, [entities.connector]:{state:'unknown'},
    [entities.speed]:{state:'0',attributes:{unit_of_measurement:'km/h'}},
    'sun.sun':{state:'above_horizon'}
  }};
  chery.setConfig({entities});
  j5.setConfig({entities,vehicle_model:model});
  chery.hass = j5.hass = hass;
  const src = card => card.shadowRoot.innerHTML.match(/<img[^>]+src="([^"]+)"/)?.[1];
  assert.ok(src(chery)?.startsWith('data:image/webp;base64,'));
  assert.equal(src(j5), j5Asset('car-day'));
  assert.notEqual(src(chery), src(j5));

  const change = (values, sun) => {
    for (const [key,state] of Object.entries(values)) hass.states[entities[key]].state=state;
    if (sun) hass.states['sun.sun'].state=sun;
    chery.hass = j5.hass = hass;
  };
  change({charging:'on',connector:'ac'},'below_horizon');
  assert.equal(src(j5), j5Asset('car-night'));
  assert.match(j5.shadowRoot.innerHTML,/Charging · AC · Home/);
  assert.notEqual(src(chery),src(j5));
  change({charging:'on',connector:'dc',at_home:'off'},'above_horizon');
  assert.equal(src(j5), j5Asset('town-day'));
  assert.match(j5.shadowRoot.innerHTML,/Charging · DC · Away/);
  change({charging:'off',connector:'unknown',speed:'45',at_home:'on'},'below_horizon');
  assert.equal(src(j5), j5Asset('town-night'));
  assert.match(j5.shadowRoot.innerHTML,/On the Road · Home/);
  change({speed:'0',at_home:'unavailable'});
  assert.equal(src(j5), j5Asset('car-night'));
  assert.match(j5.shadowRoot.innerHTML,/<\/i>Parked<\/div>/);
  change({charging:'on',connector:'dc'},'above_horizon');
  assert.equal(src(j5), j5Asset('car-day'));
  assert.match(j5.shadowRoot.innerHTML,/<\/i>Charging · DC<\/div>/);
  change({charging:'off',connector:'unknown',speed:'45'},'below_horizon');
  assert.equal(src(j5), j5Asset('town-night'));
  change({speed:'0'});
  change({at_home:'on',charging:'on',connector:'ac'});
  j5.setConfig({entities,vehicle_model:model,images:{default:'/local/default.webp','plug-night':'/local/plug.webp'}});
  assert.equal(src(j5),'/local/plug.webp');
  j5.setConfig({entities,vehicle_model:model,image_pack:'none',images:{default:'/local/default.webp'}});
  assert.equal(src(j5),'/local/default.webp');
  j5.setConfig({entities,vehicle_model:model,show_image:false,images:{default:'/local/default.webp'}});
  assert.equal(src(j5),undefined);
  j5.setConfig({entities,vehicle_model:'invalid'});
  assert.equal(src(j5),src(chery));
});

test('J5 has five separate masks and a local transparent top view across Condition Card backgrounds', () => {
  const { elements, context } = runtime();
  runInContext(packPrelude+'\nglobalThis.packs = vehiclePacks;\n}',context);
  const config = {vehicle_model:model,vehicle_colour:'custom',custom_colour:'#aacccc'};
  const side = context.packs.get(config,'side'), condition = context.packs.get(config,'condition');
  const artwork = [...Object.values(side.images),condition.day];
  assert.equal(artwork.length,5);
  assert.equal(new Set(artwork.map(image => image.mask.paint)).size,5);
  for (const [key,image] of Object.entries(side.images)) assert.equal(image.src,j5Asset(key));
  assert.equal(condition.day.src,j5Asset('top'));
  assert.equal(condition.night,condition.day);
  const top = Buffer.from(condition.day.src.split(',')[1],'base64');
  assert.ok(top.includes(Buffer.from('ALPH')) || (top.toString('ascii',12,16)==='VP8X' && (top[20]&0x10)));
  runInContext(bundle,context);
  const card = new (elements.get(names[1]))();
  for (const background of ['day','night','studio']) {
    card.setConfig({...config,vehicle_colour:'original',background});
    card.hass = {states:{}};
    assert.ok(card.shadowRoot.innerHTML.includes(j5Asset('top')));
    assert.match(card.shadowRoot.innerHTML,/--marker-edge:67%/);
  }
});

for (const name of names.slice(0,2)) {
  test(name+' persists model independently of device and retains supported custom colour and overrides', () => {
    const { editor, events, field, edit } = editorFixture(name,{
      device:'one',vehicle_colour:'purple',entities:{battery:'sensor.override'}, labels:{range:'Custom'}
    },vehicleRegistry('one','two'));
    assert.equal(field('vehicle_model').data.vehicle_model,'chery_q_ev');
    edit('vehicle_model',model);
    const saved = events.at(-1);
    assert.equal(saved.vehicle_model,model);
    assert.equal(saved.device,'one');
    assert.equal(saved.entities.battery,'sensor.override');
    assert.equal(saved.labels.range,'Custom');
    assert.equal(saved.vehicle_colour,'original');
    editor.setConfig(saved);
    assert.equal(field('vehicle_model').data.vehicle_model,model);
    const choices = field('vehicle_colour').schema[0].selector.select.options;
    assert.deepEqual(Array.from(choices, x=>x.value),['original','white','silver','black','custom']);
    edit('vehicle_colour','custom');
    editor.setConfig({...events.at(-1),custom_colour:'#124578'});
    edit('vehicle_model','chery_q_ev');
    assert.equal(events.at(-1).vehicle_colour,'custom');
    assert.equal(events.at(-1).custom_colour,'#124578');
  });
}

function vehiclePreview({ home, missing, night, charging = 'off', connector, speed, wall, ...config } = {}) {
  const { elements, context } = runtime();
  runInContext(bundle, context);
  const card = new (elements.get(names[0]))();
  const entities = { battery: 'sensor.soc', charging: 'binary_sensor.charging',
    connector: 'sensor.connector', speed: 'sensor.speed' };
  if (home || missing) entities.at_home = 'binary_sensor.home';
  const states = {
    'sensor.soc': { state: '60' },
    'binary_sensor.charging': { state: charging },
    'sun.sun': { state: night ? 'below_horizon' : 'above_horizon' }
  };
  if (home) states['binary_sensor.home'] = { state: home };
  if (connector) states['sensor.connector'] = { state: connector };
  if (speed) states['sensor.speed'] = { state: speed, attributes: { unit_of_measurement: 'km/h' } };
  if (wall) states['sensor.wall'] = { state: wall, attributes: { unit_of_measurement: 'kW' } };
  card.setConfig({ entities, ...config });
  card.hass = { states };
  const html = card.shadowRoot.innerHTML;
  return { src: html.match(/<img[^>]+src="([^"]+)"/)?.[1],
    badge: html.match(/<div class="st"><i[^>]*><\/i>([^<]*)/)[1],
    location: card.location(), wallPower: html.includes('Wall Power') };
}

test('missing and unavailable locations use parked artwork without claiming a location', () => {
  const day = vehiclePreview({ home: 'on' }), night = vehiclePreview({ home: 'on', night: true });
  assert.ok(day.src && night.src && day.src !== night.src);
  assert.equal(day.badge, 'Parked · Home');
  for (const input of [{}, { missing: true }, { home: 'unknown' }, { home: 'unavailable' },
    { home: 'on', location: 'device_tracker.missing' }]) {
    const view = vehiclePreview(input);
    assert.equal(view.location, 'unknown');
    assert.equal(view.badge, 'Parked');
    assert.ok(view.src === day.src);
    assert.ok(vehiclePreview({ ...input, night: true }).src === night.src);
  }
  const incomplete = vehiclePreview({ charging: 'unknown' });
  assert.equal(incomplete.badge, 'Charging Status Unknown');
  assert.ok(incomplete.src === day.src);
});

test('dedicated scenes and scoped AC meter decisions stay independent of parked fallback', () => {
  const parked = vehiclePreview().src;
  for (const input of [{ speed: '45' }, { connector: 'dc', charging: 'on' }]) {
    const view = vehiclePreview(input);
    assert.ok(view.src && view.src !== parked && view.src === vehiclePreview({ ...input, home: 'on' }).src);
    assert.equal(view.badge, input.speed ? 'On the Road' : 'Charging · DC');
  }
  const ac = { connector: 'ac', charging: 'on', charger_power: 'sensor.wall', wall: '7' };
  const unknown = vehiclePreview(ac);
  assert.equal(unknown.badge, 'Charging · AC');
  assert.ok(unknown.src === parked);
  assert.equal(unknown.wallPower, false);
  assert.equal(vehiclePreview({ ...ac, charger_scope: 'any' }).wallPower, true);
  assert.equal(vehiclePreview({ ...ac, wall: '0' }).badge, 'Charging · AC');
  const home = vehiclePreview({ ...ac, home: 'on' });
  assert.ok(home.src && home.src !== parked && home.wallPower);
  const away = vehiclePreview({ ...ac, home: 'off' });
  assert.ok(away.src === vehiclePreview({ home: 'off' }).src && away.src !== parked);
  assert.equal(away.badge, 'Charging · AC · Away');
});

test('fallback respects local image mappings, image pack and visibility', () => {
  const images = { 'car-night': '/local/night.webp', car: '/media/car.webp',
    'public-ac': '/local/public.webp', default: '/local/default.webp' };
  assert.equal(vehiclePreview({ images, night: true }).src, images['car-night']);
  assert.equal(vehiclePreview({ images, image_pack: 'none' }).src, images.car);
  assert.equal(vehiclePreview({ images, connector: 'ac', home: 'off' }).src, images['public-ac']);
  assert.equal(vehiclePreview({ images: { default: images.default } }).src, images.default);
  assert.equal(vehiclePreview({ image_pack: 'none' }).src, undefined);
  assert.equal(vehiclePreview({ images, show_image: false }).src, undefined);
});
