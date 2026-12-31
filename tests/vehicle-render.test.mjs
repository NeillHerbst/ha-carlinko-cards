import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../src/vehicle-render.js', import.meta.url), 'utf8');
const epoch = Date.parse('2026-12-28T12:00:00Z');
const load = globals => runInNewContext(source + '\n({ vehicleReading, VehicleUpdateTimer, VehicleArtwork, preserveVehicleFocus })', globals);

test('reading age uses clock boundaries, including the strict stale threshold', () => {
  const { vehicleReading } = load();
  const raw = new Date(epoch).toISOString();
  const read = offset => vehicleReading(raw, 0.5, epoch + offset);
  assert.equal(read(-500).text, 'Last Reading 0 s Ago');
  assert.equal(read(29999).nextAge, epoch + 30000);
  assert.equal(read(30000).text, 'Last Reading 30 s Ago');
  assert.equal(read(30000).nextStale, epoch + 30001);
  assert.equal(read(30001).text, 'Data May Be Stale · Last Reading 30 s Ago');
  assert.equal(read(59999).nextAge, epoch + 60000);
  assert.equal(read(60000).text, 'Data May Be Stale · Last Reading 1 min Ago');
  assert.equal(read(60000).nextAge, epoch + 120000);
});

test('missing, unavailable and invalid timestamps do not schedule age or stale work', () => {
  const { vehicleReading } = load();
  for (const raw of [undefined, '', 'unknown', 'unavailable', 'invalid']) {
    const reading = vehicleReading(raw, 1, epoch);
    assert.equal(reading.text, 'Last Reading Unknown');
    assert.equal(reading.nextAge, Infinity);
    assert.equal(reading.nextStale, Infinity);
  }
  assert.equal(vehicleReading(new Date(epoch).toISOString(), 0, epoch + 3600000).stale, false);
});

test('vehicle clock timers deduplicate, stop when hidden or detached and remain independent', () => {
  const callbacks = new Map();
  let id = 0;
  const { VehicleUpdateTimer } = load({
    setTimeout(callback, ms) { callbacks.set(++id, { callback, ms }); return id; },
    clearTimeout: key => callbacks.delete(key),
  });
  const first = new VehicleUpdateTimer(), second = new VehicleUpdateTimer();
  const calls = [];
  const card = { isConnected: true, updateTime: () => calls.push('first') };
  const other = { isConnected: true, updateTime: () => calls.push('second') };
  first.schedule(card, epoch + 1000, epoch);
  first.schedule(card, epoch + 1000, epoch + 200);
  second.schedule(other, epoch + 2000, epoch);
  assert.deepEqual([...callbacks.keys()], [1, 2]);
  assert.equal(callbacks.get(1).ms, 1000);
  first.schedule(card, Infinity, epoch);
  assert.deepEqual([...callbacks.keys()], [2]);
  card.isConnected = false;
  first.schedule(card, epoch + 4000, epoch + 1000);
  assert.deepEqual([...callbacks.keys()], [2]);
  callbacks.get(2).callback();
  assert.deepEqual(calls, ['second']);
  assert.equal(second.id, undefined);
  first.stop();
  card.isConnected = true;
  first.schedule(card, epoch + 4100, epoch + 4000);
  assert.equal(callbacks.get(3).ms, 100);
  first.stop();
  assert.equal(callbacks.has(3), false);
});

test('paint cache keys distinguish model, artwork, colour and lighting and keep two encoded images', async () => {
  const { VehicleArtwork } = load();
  const artwork = new VehicleArtwork();
  const img = { isConnected: true, decode: async () => {} };
  const makePaint = output => () => ({ toDataURL: () => output });
  artwork.select('art', ['chery', 'parked', 'blue', false], makePaint('day'));
  await artwork.apply(img);
  artwork.select('art', ['chery', 'parked', 'blue', true], makePaint('night'));
  await artwork.apply(img);
  assert.equal(img.src, 'night');
  assert.equal(artwork.select('art', ['chery', 'parked', 'blue', false]).url, 'day');
  assert.equal(artwork.select('art', ['jaecoo', 'parked', 'blue', false], makePaint('other pack')).url, 'art');
  await artwork.apply(img);
  assert.equal(img.src, 'other pack');
  assert.equal(artwork.cache.length, 2);
  assert.equal(artwork.select('art', ['chery', 'parked', 'blue', true]).url, 'art');
  assert.equal(artwork.select('art', ['chery', 'parked', 'red', false]).url, 'art');
  assert.equal(artwork.select('replacement', ['chery', 'parked', 'blue', false]).url, 'replacement');
});

test('late decodes, detached nodes and failures cannot replace current artwork', async () => {
  const { artwork, timers } = paintFixture();
  const paint = () => ({ toDataURL: () => 'painted' });
  let release;
  const img = { src: 'original', isConnected: true, decode: () => new Promise(resolve => { release = resolve; }) };
  artwork.select(img.src, ['first'], paint);
  const first = artwork.apply(img);
  artwork.select('original', []);
  release();
  await first;
  assert.equal(img.src, 'original');

  artwork.select('original', ['second'], paint);
  const second = artwork.apply(img);
  artwork.stop();
  release();
  await second;
  assert.equal(img.src, 'original');
  assert.equal(artwork.cache.length, 0);

  img.decode = async () => { throw Error('Decode failed'); };
  await artwork.apply(img);
  assert.deepEqual([...timers.values()].map(timer => timer.delay), [500]);
  assert.equal(img.src, 'original');

  artwork.select('original', ['third'], paint);
  img.decode = async () => {};
  await artwork.apply(img);
  assert.equal(img.src, 'painted');
});

function paintFixture() {
  const timers = new Map(), warnings = [];
  let id = 0;
  const { VehicleArtwork } = load({
    console: { warn: (...args) => warnings.push(args) },
    setTimeout(callback, delay) { timers.set(++id, { callback, delay }); return id; },
    clearTimeout(key) { timers.delete(key); },
  });
  return {
    artwork: new VehicleArtwork(), VehicleArtwork, timers, warnings,
    fire(key = timers.keys().next().value) {
      const { callback } = timers.get(key);
      timers.delete(key);
      return callback();
    },
  };
}

for (const stage of ['decode', 'paint']) {
  test(`temporary ${stage} failure recovers after cooldown without state-driven retries`, async () => {
    const { artwork, timers, warnings, fire } = paintFixture();
    let decodes = 0, paints = 0;
    const img = { src: 'original', isConnected: true, async decode() {
      if (++decodes === 1 && stage === 'decode') throw Error('Decode failed');
    } };
    artwork.select(img.src, ['blue'], () => {
      if (++paints === 1 && stage === 'paint') throw Error('Paint failed');
      return { toDataURL: () => 'painted' };
    });
    await artwork.apply(img);
    assert.equal(img.src, 'original');
    assert.equal(artwork.cache.length, 0);
    for (let i = 0; i < 30; i++) await artwork.apply(img);
    assert.equal(decodes, 1);
    assert.deepEqual([...timers.values()].map(timer => timer.delay), [500]);
    await fire();
    assert.equal(decodes, 2);
    assert.equal(img.src, 'painted');
    assert.equal(artwork.cache.length, 1);
    assert.equal(warnings.length, 0);
    assert.equal(timers.size, 0);
  });
}

test('paint retry budget is bounded, logs once and resets on reconnect', async () => {
  const { artwork, timers, warnings, fire } = paintFixture();
  let attempts = 0, fails = true;
  const img = { src: 'original', isConnected: true, async decode() {
    attempts++;
    if (fails) throw Error('Decode failed');
  } };
  artwork.select(img.src, ['blue'], () => ({ toDataURL: () => 'painted' }));
  await artwork.apply(img);
  await fire();
  assert.deepEqual([...timers.values()].map(timer => timer.delay), [1000]);
  await fire();
  await artwork.apply(img);
  assert.equal(attempts, 3);
  assert.equal(warnings.length, 1);
  assert.equal(timers.size, 0);
  assert.equal(img.src, 'original');
  artwork.stop();
  fails = false;
  await artwork.resume(img);
  assert.equal(attempts, 4);
  assert.equal(img.src, 'painted');
});

test('disconnect and configuration changes cancel only their own pending paint retries', async () => {
  const { artwork, VehicleArtwork, timers, fire } = paintFixture();
  const second = new VehicleArtwork();
  const img = () => ({ src: 'original', isConnected: true, decode: async () => { throw Error('Decode failed'); } });
  const firstImg = img(), secondImg = img();
  const paint = colour => () => ({ toDataURL: () => colour });
  artwork.select('original', ['blue'], paint('blue'));
  second.select('original', ['red'], paint('red'));
  await Promise.all([artwork.apply(firstImg), second.apply(secondImg)]);
  const [firstTimer, secondTimer] = timers.keys();
  const superseded = timers.get(firstTimer).callback;
  const detached = timers.get(secondTimer).callback;
  artwork.select('original', ['green'], paint('green'));
  assert.deepEqual([...timers.keys()], [secondTimer]);
  firstImg.decode = secondImg.decode = async () => {};
  await artwork.apply(firstImg);
  await superseded();
  assert.equal(firstImg.src, 'green');
  await fire(secondTimer);
  assert.equal(secondImg.src, 'red');

  second.select('original', ['yellow'], paint('yellow'));
  secondImg.decode = async () => { throw Error('Decode failed'); };
  await second.apply(secondImg);
  const cancelled = [...timers.values()][0].callback;
  second.stop();
  secondImg.isConnected = false;
  await cancelled();
  await detached();
  assert.equal(timers.size, 0);
  assert.equal(secondImg.src, 'red');
});

test('focus is restored by logical control after matching entities reorder', () => {
  const { preserveVehicleFocus } = load();
  const doc = { body: {} };
  doc.activeElement = doc.body;
  const root = { host: {}, querySelectorAll: () => controls };
  const control = key => ({
    ownerDocument: doc, isConnected: true, dataset: { e: 'sensor.range', focusKey: key },
    focus() { root.activeElement = this; },
  });
  const range = control('main-range'), added = control('range-added'), replacement = control('main-range');
  let controls = [range];
  range.focus();
  preserveVehicleFocus(root, () => {
    range.isConnected = false;
    root.activeElement = null;
    controls = [added, replacement];
  });
  assert.equal(root.activeElement, replacement);
  preserveVehicleFocus(root, () => {
    replacement.isConnected = false;
    root.activeElement = null;
    controls = [added];
  });
  assert.equal(root.activeElement, null);

  added.focus();
  const external = {};
  preserveVehicleFocus(root, () => {
    added.isConnected = false;
    root.activeElement = null;
    doc.activeElement = external;
    controls = [control('range-added')];
  });
  assert.equal(root.activeElement, null);
  assert.equal(doc.activeElement, external);
});
