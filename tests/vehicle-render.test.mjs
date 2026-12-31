import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../src/vehicle-render.js', import.meta.url), 'utf8');
const epoch = Date.parse('2026-12-28T12:00:00Z');
const load = globals => runInNewContext(source + '\n({ vehicleReading, VehicleUpdateTimer, VehicleArtwork })', globals);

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
  const warnings = [];
  const { VehicleArtwork } = load({ console: { warn: (...args) => warnings.push(args) } });
  const artwork = new VehicleArtwork();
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
  assert.equal(warnings.length, 1);
  assert.equal(img.src, 'original');

  artwork.select('original', ['third'], paint);
  img.decode = async () => {};
  await artwork.apply(img);
  assert.equal(img.src, 'painted');
});
