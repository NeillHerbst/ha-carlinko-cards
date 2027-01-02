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
    const allCards = [...names, 'carlinko-trip-analysis-card', 'carlinko-trip-consumption-card'];
    assert.equal(elements.size, 10);
    assert.deepEqual(Array.from(context.window.customCards, row => row.type), allCards);
    for (const name of allCards) assert.equal(elements.get(name).getConfigElement().tag, name + '-editor');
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
      set schema(value) { this.nativeSchema=value; },
      get schema() { return this.nativeSchema?.[0]?.type==='grid'?this.nativeSchema[0].schema:this.nativeSchema; },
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
    ['CarLinko Vehicle Card','CarLinko Vehicle Condition Card','CarLinko Trips Card', 'CarLinko Trip Analysis Card', 'CarLinko Trip Consumption Comparison Card']);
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

for (const [model, directory] of [['jaecoo_j5_ev', 'jaecoo-j5-ev'], ['omoda_e5', 'omoda-e5']]) {
  const packAsset = scene => 'data:image/webp;base64,' +
    readFileSync(new URL('../assets/' + directory + '/' + scene + '.webp', import.meta.url)).toString('base64');

  test(model+' side views keep operational state independent of the selected pack and its fallbacks', () => {
    const { elements, context } = runtime();
    runInContext(bundle, context);
    const Card = elements.get(names[0]);
    const chery = new Card(), selected = new Card();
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
    selected.setConfig({entities,vehicle_model:model});
    chery.hass = selected.hass = hass;
    const src = card => card.shadowRoot.innerHTML.match(/<img[^>]+src="([^"]+)"/)?.[1];
    assert.ok(src(chery)?.startsWith('data:image/webp;base64,'));
    assert.equal(src(selected), packAsset('car-day'));
    assert.notEqual(src(chery), src(selected));

    const change = (values, sun) => {
      for (const [key,state] of Object.entries(values)) hass.states[entities[key]].state=state;
      if (sun) hass.states['sun.sun'].state=sun;
      chery.hass = selected.hass = hass;
    };
    change({charging:'on',connector:'ac'},'below_horizon');
    assert.equal(src(selected), packAsset('car-night'));
    assert.match(selected.shadowRoot.innerHTML,/Charging · AC · Home/);
    assert.notEqual(src(chery),src(selected));
    change({charging:'on',connector:'dc',at_home:'off'},'above_horizon');
    assert.equal(src(selected), packAsset('town-day'));
    assert.match(selected.shadowRoot.innerHTML,/Charging · DC · Away/);
    change({charging:'off',connector:'unknown',speed:'45',at_home:'on'},'below_horizon');
    assert.equal(src(selected), packAsset('town-night'));
    assert.match(selected.shadowRoot.innerHTML,/On the Road · Home/);
    change({speed:'0',at_home:'unavailable'});
    assert.equal(src(selected), packAsset('car-night'));
    assert.match(selected.shadowRoot.innerHTML,/<\/i>Parked<\/div>/);
    change({charging:'on',connector:'dc'},'above_horizon');
    assert.equal(src(selected), packAsset('car-day'));
    assert.match(selected.shadowRoot.innerHTML,/<\/i>Charging · DC<\/div>/);
    change({charging:'off',connector:'unknown',speed:'45'},'below_horizon');
    assert.equal(src(selected), packAsset('town-night'));
    change({speed:'0'});
    change({at_home:'on',charging:'on',connector:'ac'});
    selected.setConfig({entities,vehicle_model:model,images:{default:'/local/default.webp','plug-night':'/local/plug.webp'}});
    assert.equal(src(selected),'/local/plug.webp');
    selected.setConfig({entities,vehicle_model:model,image_pack:'none',images:{default:'/local/default.webp'}});
    assert.equal(src(selected),'/local/default.webp');
    selected.setConfig({entities,vehicle_model:model,show_image:false,images:{default:'/local/default.webp'}});
    assert.equal(src(selected),undefined);
    selected.setConfig({entities,vehicle_model:'invalid'});
    assert.equal(src(selected),src(chery));
  });

  test(model+' has five separate masks and a local transparent top view across Condition Card backgrounds', () => {
    const { elements, context } = runtime();
    runInContext(packPrelude+'\nglobalThis.packs = vehiclePacks;\n}',context);
    const config = {vehicle_model:model,vehicle_colour:'custom',custom_colour:'#aacccc'};
    const side = context.packs.get(config,'side'), condition = context.packs.get(config,'condition');
    const artwork = [...Object.values(side.images),condition.day];
    assert.equal(artwork.length,5);
    assert.equal(new Set(artwork.map(image => image.mask.paint)).size,5);
    for (const [key,image] of Object.entries(side.images)) assert.equal(image.src,packAsset(key));
    assert.equal(condition.day.src,packAsset('top'));
    assert.equal(condition.night,condition.day);
    const top = Buffer.from(condition.day.src.split(',')[1],'base64');
    assert.ok(top.includes(Buffer.from('ALPH')) || (top.toString('ascii',12,16)==='VP8X' && (top[20]&0x10)));
    runInContext(bundle,context);
    const card = new (elements.get(names[1]))();
    for (const background of ['day','night','studio']) {
      card.setConfig({...config,vehicle_colour:'original',background});
      card.hass = {states:{}};
      assert.ok(card.shadowRoot.innerHTML.includes(packAsset('top')));
      assert.match(card.shadowRoot.innerHTML,/--marker-edge:67%/);
    }
  });

  for (const name of names.slice(0,2)) {
    test(model+' '+name+' persists model independently of device and retains supported custom colour and overrides', () => {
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
      assert.deepEqual(Array.from(choices, x=>x.value),['original','silver','black','custom']);
      edit('vehicle_colour','custom');
      editor.setConfig({...events.at(-1),custom_colour:'#124578'});
      edit('vehicle_model','chery_q_ev');
      assert.equal(events.at(-1).vehicle_colour,'custom');
      assert.equal(events.at(-1).custom_colour,'#124578');
    });
  }

}

test('paint defaults, legacy aliases and custom preset restoration agree in both card editors', () => {
  const { context } = runtime();
  runInContext(packPrelude+'\nglobalThis.packs=vehiclePacks;\n}',context);
  const { packs } = context;
  for(const model of ['chery_q_ev','jaecoo_j5_ev','omoda_e5']){
    for(const [i,view] of ['side','condition'].entries()){
      const config={vehicle_model:model};
      const chery=model==='chery_q_ev';
      const label=chery&&view==='side'?'Cream / Beige':'White';
      const other=chery?(view==='side'?'White':'Cream / Beige'):null;
      const labels=Array.from(packs.colourOptions(config,view),choice=>choice[1]);
      assert.deepEqual(labels,chery
        ? [label,other,'Purple (Lavender)','Silver','Grey','Black','Blue','Green','Custom']
        : ['White','Silver','Black','Custom']);
      const defaultKey=packs.preset(config,view)[0];
      for(const key of [undefined,'original',defaultKey,...(chery?[]:['white','cream'])]){
        const legacy={...config,vehicle_colour:key};
        assert.equal(packs.colour(legacy,view),null);
        const { field, edit, events, editor }=editorFixture(names[i],legacy,vehicleRegistry('one'));
        assert.equal(field('vehicle_colour').data.vehicle_colour,defaultKey);
        edit('vehicle_colour','custom');
        assert.equal(events.at(-1).colour_preset,defaultKey);
        assert.match(events.at(-1).custom_colour,/^#[0-9a-f]{6}$/i);
        editor.setConfig(events.at(-1));
        edit('vehicle_colour',defaultKey);
        assert.equal(packs.colour(events.at(-1),view),null);
      }
      assert.notEqual(packs.colour({...config,vehicle_colour:'silver'},view),null);
      if(chery)assert.notEqual(packs.colour({...config,vehicle_colour:view==='side'?'white':'cream'},view),null);
    }
  }
});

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

// Translation keys, entity IDs and states as created by the ha-carlinko integration.
function carlinkoFixture(rows) {
  const entities = {}, states = {};
  for (const [id, translation_key, state, unit] of rows) {
    entities[id] = { device_id: 'demo', platform: 'carlinko', translation_key };
    states[id] = { state, attributes: { unit_of_measurement: unit } };
  }
  return { entities, states };
}

test('Condition discovers the ha-carlinko 12 V battery by key or entity ID', () => {
  const { elements, context } = runtime();
  runInContext(bundle, context);
  for (const row of [['sensor.demo_bateria_12v', 'volt12', '13.0', 'V'], ['sensor.demo_12v_battery', undefined, '13.0', 'V']]) {
    const card = new (elements.get(names[1]))();
    card.setConfig({ device: 'demo' });
    card.hass = carlinkoFixture([['sensor.demo_battery_level', 'battery', '91', '%'], row]);
    assert.match(card.shadowRoot.innerHTML, new RegExp('data-e="' + row[0] + '"[^>]*>.*?13\\.0 V'));
  }
});

test('Condition shows indirect tyre status only without a pressure entity', () => {
  const { elements, context } = runtime();
  runInContext(bundle, context);
  const html = (rows, config = {}) => {
    const card = new (elements.get(names[1]))();
    card.setConfig(config);
    card.hass = carlinkoFixture(rows);
    return card.shadowRoot.innerHTML;
  };
  const state = value => ['sensor.demo_tyre_front_left_status', 'tyre_front_left_state', value];
  assert.match(html([state('normal')]), /value status normal"[^>]*>Normal</);
  assert.match(html([state('insufficient')]), /value status warning"[^>]*>Insufficient</);
  assert.match(html([state('under_inflated')]), /value status critical"[^>]*>Under-inflated</);
  assert.match(html([state('unavailable')]), /value status unknown"[^>]*>Unknown</);
  assert.doesNotMatch(html([state('normal')], { display: { pressure: 'warnings' } }), /value status/);
  const both = html([state('normal'), ['sensor.demo_tyre_front_left_pressure', 'tyre_front_left_pressure', '44.2', 'psi']]);
  assert.doesNotMatch(both, /value status/);
  assert.match(both, />3\.0<span class="unit">bar/);
});

const withSunroof = (state, id = 'cover.demo_sunroof') => carlinkoFixture([['sensor.demo_battery_level', 'battery', '91', '%'],
  ...(state ? [[id, id === 'cover.demo_sunroof' ? 'sunroof' : undefined, state]] : [])]);
const markup = card => card.shadowRoot.innerHTML.replace(/<style>[\s\S]*?<\/style>/g, '');

test('both vehicle cards warn about the sunroof until it is closed', () => {
  const { elements, context } = runtime();
  runInContext(bundle, context);
  const html = (index, state, config = {}, id) => {
    const card = new (elements.get(names[index]))();
    card.setConfig(config);
    card.hass = withSunroof(state, id);
    return markup(card);
  };
  for (const state of ['open', 'opening', 'closing', 'ajar', 'on']) {
    assert.match(html(0, state), /data-e="cover\.demo_sunroof" data-focus-key="sunroof"[^>]*>.*?Sunroof Open/, state);
    assert.match(html(1, state), /class="roof-marker" data-e="cover\.demo_sunroof" data-focus-key="roof-marker"/, state);
    assert.match(html(1, state), /data-focus-key="summary-sunroof"[^>]*>.*?Sunroof Open/, state);
  }
  for (const [state, label] of [['closed', 'Closed'], ['off', 'Closed'], ['unknown', 'Unknown'], ['unavailable', 'Unknown']]) {
    assert.doesNotMatch(html(0, state), /Sunroof/, state);
    assert.doesNotMatch(html(1, state), /roof-marker/, state);
    assert.match(html(1, state), new RegExp('Sunroof ' + label), state);
  }
  assert.doesNotMatch(html(1, 'closed', { display: { sunroof: 'warnings' } }), /Sunroof/);
  assert.match(html(1, 'closing', { display: { sunroof: 'warnings' } }), /roof-marker/);
  assert.doesNotMatch(html(1, 'open', { display: { sunroof: 'hidden' } }), /unroof|roof-marker/);
  assert.doesNotMatch(html(1, 'open'), /Window Open/);
  for (const index of [0, 1]) {
    assert.doesNotMatch(html(index, null), /Sunroof/);
    // A manual entity needs no matching name, and null turns discovery off.
    const manual = 'binary_sensor.roof_contact';
    assert.doesNotMatch(html(index, 'on', {}, manual), /Sunroof/);
    assert.match(html(index, 'on', { entities: { sunroof: manual } }, manual), /data-e="binary_sensor\.roof_contact"[^>]*>.*?Sunroof Open/);
    assert.doesNotMatch(html(index, 'open', { entities: { sunroof: null } }), /Sunroof/);
  }
});

test('both vehicle cards read opening, lock and climate states the same way', () => {
  const { elements, context } = runtime();
  runInContext(bundle, context);
  const render = (index, id, translation_key, state, attributes = {}) => {
    const card = new (elements.get(names[index]))();
    card.setConfig({});
    card.hass = { language: 'en', states: { 'sensor.demo_battery': { state: '91', attributes: { unit_of_measurement: '%' } }, [id]: { state, attributes } }, entities: {
      'sensor.demo_battery': { device_id: 'demo', platform: 'carlinko', translation_key: 'battery' },
      [id]: { device_id: 'demo', platform: 'carlinko', translation_key } } };
    return markup(card);
  };
  const same = (id, key, state, on, warning, attributes) => {
    for (const index of [0, 1]) assert.equal(render(index, id, key, state, attributes).includes(warning), on, [names[index], key, state].join());
  };
  for (const [id, key, warning] of [['binary_sensor.demo_a', 'door_front_left', 'Door Open'], ['cover.demo_b', 'window_front_left', 'Window Open'],
    ['cover.demo_c', 'windows', 'Window Open'], ['cover.demo_d', 'liftgate', 'Boot Open']]) {
    for (const state of ['on', 'open', 'opening', 'closing', 'ajar']) same(id, key, state, true, warning);
    for (const state of ['off', 'closed', 'unknown', 'unavailable']) same(id, key, state, false, warning);
  }
  for (const state of ['unlocked', 'unlocking', 'open', 'opening', 'on']) same('lock.demo', 'lock', state, true, 'Unlocked');
  for (const state of ['locked', 'locking', 'off', 'jammed', 'unavailable']) same('lock.demo', 'lock', state, false, 'Unlocked');
  same('climate.demo', 'ac', 'cool', true, 'Climate On');
  same('climate.demo', 'ac', 'cool', true, 'Climate On', { hvac_action: 'cooling' });
  for (const hvac_action of ['idle', 'off']) same('climate.demo', 'ac', 'cool', false, 'Climate On', { hvac_action });
  for (const state of ['off', 'unknown', 'unavailable']) same('climate.demo', 'ac', state, false, 'Climate On');
});

test('live sunroof changes only affect its own regions', () => {
  const { elements, context } = runtime();
  runInContext(bundle, context);
  const [car, condition] = [0, 1].map(index => {
    const card = new (elements.get(names[index]))();
    card.setConfig({ vehicle_model: 'omoda_e5' });
    card.hass = withSunroof('closed');
    return card;
  });
  const regions = card => new Map([...card._sections, ...(card._field || card._hero)]);
  const changed = (card, state) => {
    const before = regions(card);
    card.hass = withSunroof(state);
    return [...regions(card)].filter(([key, html]) => html !== before.get(key)).map(([key]) => key);
  };
  for (const [state, warns, marks] of [['opening', true, true], ['open', false, false], ['closing', false, false], ['closed', true, true],
    ['open', true, true], ['unavailable', true, true]]) {
    assert.deepEqual(changed(car, state), warns ? ['.chips'] : [], state);
    assert.deepEqual(changed(condition, state), marks ? ['.chips', '.roof-marker'] : [], state);
    assert.ok((markup(condition).match(/class="roof-marker"/g) || []).length <= 1);
  }
});

test('Trips discovers the ha-carlinko battery regardless of its entity ID and never the 12 V one', () => {
  const { context } = runtime();
  runInContext(bundle, context);
  const { findEntities } = context.module.exports;
  const twelve = ['sensor.demo_12v_battery', 'volt12', '13.0', 'V'];
  const others = [twelve, ['sensor.demo_odometer', 'odometer', '1', 'km']];
  for (const id of ['sensor.demo_battery_level', 'sensor.demo_nivel_de_bateria'])
    assert.equal(findEntities({}, carlinkoFixture([...others, [id, 'battery', '91', '%']])).soc, id);
  assert.equal(findEntities({}, carlinkoFixture(others)).soc, undefined);
});

test('Trips keeps drives that follow any ha-carlinko charging state', () => {
  const { context } = runtime();
  runInContext(bundle, context);
  const { reconstruct } = context.module.exports;
  const entities = { odometer: 'sensor.odo', speed: 'sensor.speed', soc: 'sensor.soc', ignition: 'binary_sensor.ignition', charging: 'sensor.status' };
  const start = Date.UTC(2026, 0, 1);
  const drive = (charging, ignition = [[0, 'off'], [600, 'on'], [1200, 'off']]) => {
    const history = {};
    const add = (key, unit, rows) => {
      history[entities[key]] = rows.map(([seconds, state]) =>
        ({ t: start + seconds * 1000, state: String(state), attributes: { unit_of_measurement: unit } }));
    };
    add('odometer', 'km', [[0, 100], [900, 105], [1200, 110]]);
    add('speed', 'km/h', [[0, 0], [610, 60], [900, 61], [1195, 0]]);
    add('soc', '%', [[0, 80], [1200, 76]]);
    add('ignition', '', ignition);
    add('charging', '', charging);
    return reconstruct(history, entities, { battery_kwh: 50 }, start, start + 3600000).trips;
  };
  for (const state of ['idle', 'charge_complete', 'charge_canceled', 'stop_charging'])
    assert.equal(drive([[0, state]]).length, 1, state);
  for (const state of ['charging', 'hot_charging', 'charge_complete']) {
    const trips = drive([[0, state], [600, 'idle']]);
    assert.equal(trips.length, 1, state + ' ends with ignition-on');
    assert.equal(trips[0].distance, 10);
  }
  for (const state of ['charging', 'hot_charging']) assert.equal(drive([[0, state]]).length, 0, state);
  // Without a known parked state the start of the drive is unknown.
  assert.equal(drive([[0, 'charging'], [600, 'idle']], [[0, 'on'], [1200, 'off']]).length, 0);
});

test('OMODA E5 selects all four location scenes across driving, charging and parked states', () => {
  const asset = scene => 'data:image/webp;base64,' +
    readFileSync(new URL('../assets/omoda-e5/' + scene + '.webp', import.meta.url)).toString('base64');
  for (const night of [false, true]) {
    const lighting = night ? 'night' : 'day';
    for (const home of ['on', 'off', 'unavailable', undefined]) {
      for (const input of [{}, { speed:'45' }, { charging:'on', connector:'ac' },
        { charging:'on', connector:'dc' }, { charging:'off', connector:'ac' }]) {
        const view = vehiclePreview({ ...input, vehicle_model:'omoda_e5', night, home });
        const scene = input.speed || home === 'off' ? 'town' : 'car';
        assert.ok(view.src === asset(scene + '-' + lighting),
          JSON.stringify({ input, home, lighting, scene }));
        if (home !== 'on' && home !== 'off') assert.doesNotMatch(view.badge, /Home|Away/);
      }
    }
  }
});

for (const [name,title] of [['carlinko-trip-analysis-card','Trip Analysis'],
  ['carlinko-trip-consumption-card','Trip Consumption']]) {
  test(name+' editor persists a discovered device, manual overrides and graph options', async () => {
    const hass=vehicleRegistry('one');
    const { editor, events, field, edit, controls }=editorFixture(name,{},hass);
    await Promise.resolve();
    assert.equal(events[0].device,'one');
    assert.equal(field('entity_soc').data.entity_soc,'sensor.one_soc');
    assert.match(field('entity_soc').schema.find(field=>field.name==='entity_soc').label,/Auto/);
    assert.equal(field('name').data.name,title);
    edit('entity_soc','sensor.manual_soc');
    assert.equal(events.at(-1).entities.soc,'sensor.manual_soc');
    assert.match(field('entity_soc').schema.find(field=>field.name==='entity_soc').label,/Manual/);
    const metric=name.includes('consumption')?'total_distance':'distance';
    const label='label_'+metric, fallback=metric==='total_distance'?'Total Distance':'Distance';
    assert.equal(field(label).data[label],fallback);
    assert.equal(field(label).nativeSchema[0].type,'grid');
    assert.equal(field(label).nativeSchema[0].flatten,true);
    edit('name','Family journeys');
    assert.equal(events.at(-1).labels,undefined);
    edit(label,'  My Custom Label  ');
    assert.equal(events.at(-1).labels[metric],'  My Custom Label  ');
    edit(label,'');
    assert.equal(events.at(-1).labels,undefined);
    assert.equal(field(label).data[label],fallback);
    const advanced=['speed_gap_minutes','late_update_minutes','odometer_unit','speed_unit',
      'ignition_on','ignition_off','charging_on','charging_off'];
    const values=[10,0,'mi','mph','go','stop','plugged','idle'];
    assert.match(editor.shadowRoot.innerHTML,/Advanced Reconstruction Settings/);
    const defaultSpeed=field(advanced[0]).data[advanced[0]];
    assert.equal(defaultSpeed,5);
    for(const [index,key] of advanced.entries()){
      edit(key,values[index]);
      assert.equal(events.at(-1)[key],values[index]);
    }
    if(name.includes('consumption')){
      edit('label_total_distance','All kilometres');
      assert.equal(events.at(-1).labels.total_distance,'All kilometres');
    }
    const chart=name.includes('analysis')?'show_battery_graph':'show_average_line';
    edit(chart,false);
    assert.equal(events.at(-1).display[chart.slice(5)],false);
    controls.get('[data-restore]').onclick();
    assert.equal(events.at(-1).entities,undefined);
    assert.equal(events.at(-1).device,'one');
    assert.equal(events.at(-1).name,'Family journeys');
    editor.setConfig(events.at(-1));
    assert.equal(field(chart).data[chart],false);
  });
}
const vehicleRows = (device, prefix, rows) => rows.map(([id, key]) => [id.replace('.', '.' + prefix + '_'), key, device]);
const baseRows = [['sensor.battery_level', 'battery'], ['sensor.odometer', 'odometer'], ['sensor.speed', 'speed'],
  ['binary_sensor.ignition', 'ignition'], ['sensor.charging_status', 'charging_status'], ['lock.lock', 'lock']];
function discover(rows, config = {}) {
  const { elements, context } = runtime();
  runInContext(bundle, context);
  const hass = { states: {}, entities: Object.fromEntries(rows.map(([id, translation_key, device_id = 'demo', platform = 'carlinko']) =>
    [id, { device_id, platform, translation_key }])) };
  const cards = names.map(name => {
    const card = new (elements.get(name))();
    card.draw = card.render = card.refresh = () => {};
    card.setConfig(config);
    card.hass = hass;
    return card;
  });
  const [car, condition, trips] = cards;
  const labels = (key, ambiguous) => names.map(name => {
    const editor = Object.create(elements.get(name + '-editor').prototype);
    editor._hass = editor._h = hass;
    return editor.describeFields([{ name: 'entity_' + key, label: 'Sensor' }], config, { out: {}, ambiguous })[0].label;
  });
  return { car, condition, trips, labels };
}
test('every card picks the vehicle when another CarLinko device has no battery or odometer', () => {
  const garage = [['lock.garage_lock', 'lock', 'garage'], ['sensor.garage_last_reading', 'last_reading', 'garage']];
  for (const rows of [[...vehicleRows('demo', 'car', baseRows), ...garage], [...garage, ...vehicleRows('demo', 'car', baseRows)]]) {
    const { car, condition, trips } = discover(rows);
    assert.equal(car._device, 'demo');
    assert.equal(car._e.lock, 'lock.car_lock');
    assert.equal(condition._multiple, false);
    assert.equal(condition._e.lock, 'lock.car_lock');
    assert.equal(condition._e.last_reading, undefined);
    assert.equal(trips._e.soc, 'sensor.car_battery_level');
  }
});
test('several vehicles need a selected device and never mix entities', () => {
  const rows = [...vehicleRows('one', 'one', baseRows), ...vehicleRows('two', 'two', baseRows)];
  const open = discover(rows);
  assert.equal(open.car._multiple, true);
  assert.equal(open.condition._multiple, true);
  for (const card of [open.car, open.condition, open.trips]) assert.deepEqual(Object.values(card._e).filter(Boolean), []);
  for (const config of [{ device: 'two' }, { device_id: 'two' }]) {
    const { car, condition, trips } = discover(rows, config);
    for (const card of [car, condition, trips]) {
      const found = Object.values(card._e).filter(Boolean);
      assert.ok(found.length && found.every(id => id.includes('.two_')), found.join());
    }
  }
  const manual = discover(rows, { device: 'two', entities: { lock: 'lock.one_lock', soc: '' } });
  assert.equal(manual.car._e.lock, 'lock.one_lock');
  assert.equal(manual.condition._e.lock, 'lock.one_lock');
  assert.equal(manual.trips._e.soc, '');
});
test('exact translation keys win over entity IDs', () => {
  const { car, condition } = discover([...vehicleRows('demo', 'car', baseRows),
    ['binary_sensor.car_remote_climate', 'remote_climate'], ['climate.car_hvac', 'ac'], ['lock.car_child_lock', 'child_lock']]);
  assert.equal(condition._e.climate, 'climate.car_hvac');
  assert.equal(car._e.air_con, 'climate.car_hvac');
  assert.equal(condition._e.lock, 'lock.car_lock');
});
test('all cards fall back to entity IDs and leave equal matches to the user', () => {
  const keyless = vehicleRows('demo', 'car', baseRows).map(([id]) => [id]);
  const { car, condition, trips } = discover(keyless);
  assert.equal(car._e.battery, 'sensor.car_battery_level');
  assert.equal(car._e.lock, 'lock.car_lock');
  assert.equal(condition._e.lock, 'lock.car_lock');
  assert.equal(trips._e.soc, 'sensor.car_battery_level');
  const several = discover([...keyless, ['lock.car_child_lock'], ['sensor.car_average_speed']]);
  assert.equal(several.car._e.lock, undefined);
  assert.equal(several.condition._e.lock, undefined);
  assert.equal(several.trips._e.speed, undefined);
  assert.deepEqual([...several.car._ambiguous], ['speed', 'lock']);
  assert.deepEqual(several.labels('lock', ['lock']), Array(3).fill('Sensor · Multiple matches found, select manually'));
  assert.deepEqual(several.labels('lock', []), Array(3).fill('Sensor'));
  const chosen = discover([...keyless, ['lock.car_child_lock']], { entities: { lock: 'lock.car_lock' } });
  assert.equal(chosen.car._e.lock, 'lock.car_lock');
  assert.equal(chosen.car._ambiguous.length, 0);
});
test('entities that share a translation key are left to the user', () => {
  const rows = [...vehicleRows('demo', 'car', baseRows), ['sensor.car_gps', 'speed']];
  const { car, trips } = discover(rows);
  assert.equal(car._e.speed, undefined);
  assert.equal(trips._e.speed, undefined);
  assert.deepEqual([...car._ambiguous], ['speed']);
  const chosen = discover(rows, { entities: { speed: 'sensor.car_speed' } });
  assert.equal(chosen.car._e.speed, 'sensor.car_speed');
  assert.equal(chosen.car._ambiguous.length, 0);
});
test('a renamed entity keeps the role of its translation key and gets no other', () => {
  const { car, condition } = discover([['sensor.car_odometer', 'odometer'], ['sensor.car_battery_voltage', 'speed']]);
  assert.equal(car._e.speed, 'sensor.car_battery_voltage');
  assert.equal(condition._e.voltage, undefined);
  // A key that no card knows still allows the entity ID.
  const unknown = discover([['sensor.car_odometer', 'odometer'], ['sensor.car_battery_voltage', 'module_voltage']]);
  assert.equal(unknown.condition._e.voltage, 'sensor.car_battery_voltage');
});
test('a charge_state key is the detailed charging status', () => {
  const { car } = discover([['sensor.car_battery', 'battery'], ['sensor.car_charging_status', 'charge_state'], ['binary_sensor.car_charging', 'charging']]);
  assert.equal(car._e.charging_status, 'sensor.car_charging_status');
  assert.equal(car._e.charging, 'binary_sensor.car_charging');
});
test('a 12 V battery level is never the traction battery', () => {
  for (const id of ['sensor.car_12v_battery_level', 'sensor.car_aux_battery_level', 'sensor.car_low_voltage_battery_level']) {
    const { car, trips } = discover([[id], ['sensor.car_odometer']]);
    assert.equal(car._e.battery, undefined, id);
    assert.equal(trips._e.soc, undefined, id);
  }
});
test('CarLinko entities come before those another integration adds to the device', () => {
  const { car, trips } = discover([['sensor.other_battery', 'battery', 'demo', 'battery_notes'], ...vehicleRows('demo', 'car', baseRows)]);
  assert.equal(car._e.battery, 'sensor.car_battery_level');
  assert.equal(trips._e.soc, 'sensor.car_battery_level');
});
test('a combined windows cover feeds the overall status and never a single window', () => {
  const positions = ['front_left', 'front_right', 'rear_left', 'rear_right'];
  const contacts = positions.map(p => ['binary_sensor.car_window_' + p, 'window_' + p]);
  const base = vehicleRows('demo', 'car', baseRows);
  for (const keyed of [true, false]) {
    const strip = rows => keyed ? rows : rows.map(([id]) => [id]);
    const combined = discover(strip([...base, ['cover.car_windows', 'windows'], ...contacts]));
    assert.equal(combined.condition._e.windows, 'cover.car_windows');
    for (const p of positions) assert.equal(combined.condition._e['window_' + p], 'binary_sensor.car_window_' + p);
    assert.deepEqual([...combined.car._windows], ['cover.car_windows', ...contacts.map(([id]) => id)]);
    const alone = discover(strip([...base, ['cover.car_windows', 'windows']]));
    assert.equal(alone.condition._e.windows, 'cover.car_windows');
    for (const p of positions) assert.equal(alone.condition._e['window_' + p], undefined);
    const both = discover(strip([...base, ...contacts, ['cover.car_window_front_left', 'window_front_left'],
      ['binary_sensor.car_liftgate', 'liftgate'], ['cover.car_liftgate', 'liftgate']]));
    assert.equal(both.condition._e.window_front_left, 'cover.car_window_front_left');
    assert.equal(both.condition._e.window_front_right, 'binary_sensor.car_window_front_right');
    assert.equal(both.condition._e.boot, 'cover.car_liftgate');
    assert.equal(both.car._windows.length, 4);
  }
});
test('door IDs that end in a generic name keep their position', () => {
  const doors = ['front_left', 'front_right', 'rear_left', 'rear_right'].map(p => ['binary_sensor.car_' + p + '_door']);
  const { car, condition } = discover([['sensor.car_odometer'], ...doors]);
  assert.equal(condition._e.doors, undefined);
  assert.equal(condition._e.door_rear_left, 'binary_sensor.car_rear_left_door');
  assert.deepEqual([...car._doors], doors.map(([id]) => id));
  assert.equal(car._ambiguous.length, 0);
});

test('every detailed charging alias takes priority over a binary activity or cable sensor', () => {
  for(const key of ['charging_status','charging_state','charge_status','charge_state']){
    for(const metadata of [true,false]){
      const detailed=metadata?'sensor.renamed':('sensor.car_'+key);
      const rows=[['sensor.car_battery','battery'],['binary_sensor.car_charging','charging'],
        ['binary_sensor.car_plugged_in','plugged_in'],[detailed,metadata?key:undefined]];
      const {car,trips}=discover(rows);
      assert.equal(car._e.charging_status,detailed);
      assert.equal(car._e.plugged_in,'binary_sensor.car_plugged_in');
      assert.equal(trips._e.charging,detailed);
      assert.equal(discover(rows,{entities:{charging:null}}).trips._e.charging,null);
      assert.equal(discover(rows,{entities:{charging:'sensor.manual'}}).trips._e.charging,'sensor.manual');
      assert.equal(discover(rows.filter(row=>row[0]!=='binary_sensor.car_charging'&&row[0]!==detailed)).trips._e.charging,undefined);
    }
  }
});

test('both vehicle cards discover BLE location and climate sensors, and ignition supports readiness domains', () => {
  for(const [domain,key] of [['sensor','ignition_state'],['switch','ignition'],['binary_sensor','hv_ready']]){
    const id=domain+'.renamed';
    const rows=[['sensor.car_battery','battery'],['sensor.other_climate','ac'],['binary_sensor.car_ble_at_home','ble_at_home'],[id,key],
      ['sensor.car_hv_state','hv_state']];
    const { car,condition,trips }=discover(rows);
    assert.equal(car._e.ignition,id);
    assert.equal(trips._e.ignition,id);
    assert.equal(car._e.location,'binary_sensor.car_ble_at_home');
    assert.equal(condition._e.location,car._e.location);
    assert.equal(car._e.air_con,'sensor.other_climate');
    assert.equal(condition._e.climate,car._e.air_con);
    assert.equal(discover(rows.slice(0,3).concat([['sensor.car_hv_state','hv_state']])).trips._e.ignition,undefined);
    const legacy=discover(rows,{location:'sensor.legacy',entities:{at_home:'binary_sensor.manual'}});
    assert.equal(legacy.car._e.location,'sensor.legacy');
    assert.equal(legacy.condition._e.location,'sensor.legacy');
    const disabled=discover(rows,{location:'sensor.legacy',entities:{location:null}});
    assert.equal(disabled.car._e.location,null);
    assert.equal(disabled.condition._e.location,null);
  }
});

test('Overview combines detailed status with its existing binary and meter vetoes', () => {
  const {elements, context}=runtime();
  runInContext(bundle,context);
  const Card=elements.get(names[0]);
  function badge(detailed,binary,connector='ac',power=7,location='home'){
    const card=new Card();
    card.setConfig({entities:{battery:'sensor.soc',charging:'binary_sensor.charging',charging_status:'sensor.status',
      connector:'sensor.connector',charger_power:'sensor.meter',location:'sensor.location'}});
    card.hass={states:{'sensor.soc':{state:'60'},'sensor.status':{state:detailed},
      'binary_sensor.charging':{state:binary},'sensor.connector':{state:connector},
      'sensor.meter':{state:String(power),attributes:{unit_of_measurement:'kW'}},'sensor.location':{state:location}}};
    return markup(card).match(/<div class="st"><i[^>]*><\/i>([^<]*)/)[1];
  }
  assert.match(badge(' ac_charging ','unavailable'),/Charging · AC/);
  assert.match(badge('charging_dc','on','dc'),/Charging · DC/);
  assert.match(badge('charging_complete','on'),/Charge Complete/);
  assert.match(badge('charging','off'),/Not Charging/);
  assert.match(badge('charging','on','ac',0),/Not Charging/);
  assert.match(badge('charging','on','ac',0,'unrecognised'),/Charging · AC$/);
  assert.match(badge('preparing','unavailable'),/Charging Status Unknown/);
});

test('advanced state fields save and clear in all four applicable editors', () => {
  for(const name of [names[0],names[2],'carlinko-trip-analysis-card','carlinko-trip-consumption-card']){
    const {editor,field,edit,events}=editorFixture(name,{device:'one'},vehicleRegistry('one'));
    assert.match(editor.shadowRoot.innerHTML,/<details\s*><summary>Advanced State Interpretation<\/summary>/);
    assert.equal(field('charging_on_extra').data.charging_on,undefined);
    edit('charging_on_extra',' custom_charge, CUSTOM_CHARGE ');
    assert.equal(events.at(-1).device,'one');
    assert.equal(events.at(-1).charging_on,undefined);
    editor.setConfig(events.at(-1));
    assert.equal(field('charging_on_extra').data.charging_on_extra,' custom_charge, CUSTOM_CHARGE ');
    edit('charging_on_extra','');
    assert.equal(events.at(-1).charging_on_extra,undefined);
  }
});
