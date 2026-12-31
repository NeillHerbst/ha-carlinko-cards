const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { chromium } = require('playwright');
const { addBundle, entities, epoch, fixture } = require('./measure-vehicle-render.cjs');

const bundle = readFileSync('dist/ha-carlinko-cards.js', 'utf8');
const models = ['chery_q_ev', 'jaecoo_j5_ev', 'omoda_e5'];
const types = ['chery-condition-card', 'chery-car-card'];
const start = epoch + 1000;

async function prepare(browser, width, dark) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, timezoneId: 'UTC', colorScheme: dark ? 'dark' : 'light' });
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(start);
  await addBundle(page, bundle);
  await page.evaluate(({ dark, hass, entities }) => {
    document.body.style.cssText += dark
      ? ';--ha-card-background:#1c1c1c;--primary-text-color:#eee;color-scheme:dark'
      : ';--ha-card-background:#fafafa;--primary-text-color:#171717;--secondary-text-color:#555;color-scheme:light';
    window.baseConfig = { entities, show_diagnostics: true, stale_after_minutes: 0.5 };
    window.hass = hass;
    window.setState = (entity, state) => {
      window.hass = { ...hass, states: { ...window.hass.states, [entity]: { ...window.hass.states[entity], state } } };
      document.querySelectorAll('chery-condition-card,chery-car-card').forEach(card => { card.hass = window.hass; });
    };
    window.makeCard = (type, config = {}) => {
      const card = document.createElement(type);
      card.setConfig({ ...window.baseConfig, ...config });
      card.hass = window.hass;
      document.body.append(card);
      return card;
    };
    window.root = type => document.querySelector(type).shadowRoot;
    window.art = type => window.root(type).querySelector('.car,.hero [data-artwork]');
  }, { dark, hass: fixture(start), entities });
  return page;
}

async function painted(page, type) {
  await page.waitForFunction(type => {
    const node = window.art(type);
    return node instanceof HTMLCanvasElement ||
      node?.src?.startsWith('data:image/png') && node.complete && node.naturalWidth;
  }, type, { polling: 30 });
}

async function diagnostics(browser, dark, width) {
  const page = await prepare(browser, width, dark);
  try {
    await page.evaluate(types => {
      const eventLog = window.events = [];
      document.addEventListener('hass-more-info', event => eventLog.push(event.detail.entityId));
      window.hass.callService = (...args) => eventLog.push(args);
      window.initial = Object.fromEntries(types.map(type => {
        const card = window.makeCard(type);
        const root = card.shadowRoot;
        return [type, {
          card: root.querySelector('ha-card'), image: window.art(type),
          css: root.querySelector('style'), control: root.querySelector('.value,.hero'),
          diag: root.querySelector('.diag'),
        }];
      }));
    }, types);
    const condition = page.locator(types[0]), car = page.locator(types[1]);
    await condition.locator('.diag').focus();
    await page.keyboard.press('Enter');
    await page.clock.runFor(30000);
    assert.equal(await condition.locator('.diag').textContent(), 'Last Reading 30 s Ago');
    await page.clock.runFor(1);
    assert.equal(await condition.locator('.diag').textContent(), 'Data May Be Stale · Last Reading 30 s Ago');
    await page.clock.runFor(29999);
    for (const card of [condition, car]) {
      assert.equal(await card.locator('.diag').textContent(), 'Data May Be Stale · Last Reading 1 min Ago');
    }
    assert.equal(await page.evaluate(() => window.root('chery-condition-card').activeElement === window.initial['chery-condition-card'].diag), true);
    assert.equal(await condition.locator('.diag').evaluate(node => getComputedStyle(node).outlineStyle), 'solid');
    await page.keyboard.press('Space');
    await page.evaluate(() => {
      window.setState('sensor.unrelated', '100');
      window.setState('sensor.last_reading', new Date(Date.now()).toISOString());
    });
    assert.equal(await car.locator('.diag').textContent(), 'Last Reading 0 s Ago');
    assert.equal(await condition.locator('.diag').textContent(), 'Last Reading 0 s Ago');
    assert.equal(await page.evaluate(types => types.every(type => {
      const before = window.initial[type], root = window.root(type);
      return before.card === root.querySelector('ha-card') && before.css === root.querySelector('style') &&
        before.image === window.art(type) && before.control === root.querySelector('.value,.hero') &&
        before.diag === root.querySelector('.diag');
    }), types), true);

    await condition.locator('.value').focus();
    await page.evaluate(() => {
      window.setState('sensor.tyre', '1.8');
      window.setState('binary_sensor.door', 'on');
      window.setState('sensor.battery', '68');
    });
    assert.match(await condition.locator('.value').textContent(), /1\.8/);
    assert.equal(await condition.locator('.marker').count(), 1);
    assert.match(await car.locator('.rng').textContent(), /68%/);
    assert.equal(await page.evaluate(() => {
      const root = window.root('chery-condition-card');
      return root.activeElement === root.querySelector('.value') && window.art('chery-condition-card') === window.initial['chery-condition-card'].image;
    }), true);
    await page.keyboard.press('Enter');

    await car.locator('.hero').focus();
    await page.keyboard.press('Enter');
    assert.match(await car.locator('.hero').evaluate(node => getComputedStyle(node, '::before').borderTopStyle), /solid/);
    for (const [locator, pseudo] of [[car.locator('.hero'),'::after'], [condition.locator('.scene'),'::after']]) {
      assert.match(await locator.evaluate((node, pseudo) => getComputedStyle(node, pseudo).backgroundImage, pseudo), /linear-gradient/);
    }
    await car.locator('button[data-toggle]').focus();
    await page.keyboard.press('Space');
    assert.deepEqual(await page.evaluate(() => window.events), [
      'sensor.last_reading', 'sensor.last_reading', 'sensor.tyre', 'sensor.battery',
      ['homeassistant', 'turn_on', { entity_id: 'switch.preheat' }],
    ]);
    await page.evaluate(() => {
      window.setState('binary_sensor.charging', 'on');
      window.setState('sensor.remaining', '90');
      window.ready = window.root('chery-car-card').querySelector('[data-ready-at]');
    });
    assert.match(await car.locator('[data-ready-at]').innerText(), /13:31/);
    await page.clock.runFor(60000);
    assert.match(await car.locator('[data-ready-at]').innerText(), /13:32/);
    assert.equal(await page.evaluate(() => window.ready === window.root('chery-car-card').querySelector('[data-ready-at]')), true);

    await page.evaluate(() => {
      window.setState('sensor.last_reading', 'unavailable');
      const condition = document.querySelector('chery-condition-card');
      if (condition._clockTimer.id !== undefined) throw Error('unavailable reading still has a timer');
      window.setState('sensor.last_reading', new Date(Date.now()).toISOString());
      condition.setConfig({ ...window.baseConfig, display: { diagnostics: 'warnings' } });
      window.second = window.makeCard('chery-condition-card', { display: { diagnostics: 'hidden' } });
      if (window.second._clockTimer.id !== undefined) throw Error('hidden diagnostics still have a timer');
    });
    assert.equal(await condition.first().locator('.diag').count(), 0);
    await page.clock.runFor(30001);
    assert.match(await condition.first().locator('.diag').textContent(), /Data May Be Stale/);
    assert.equal(await condition.last().locator('.diag').count(), 0);
    await page.evaluate(() => {
      window.reconnect = document.querySelector('chery-condition-card');
      window.reconnect.remove();
      if (window.reconnect._clockTimer.id !== undefined) throw Error('detached card still has a timer');
    });
    await page.clock.fastForward(90000);
    await page.evaluate(() => {
      for (let i = 0; i < 2; i++) {
        document.body.append(window.reconnect);
        window.reconnect.remove();
      }
      document.body.append(window.reconnect);
      if (!window.reconnect.shadowRoot.querySelector('.diag').textContent.includes('2 min Ago')) throw Error('stale at reconnection');
      window.reconnect.shadowRoot.querySelector('.diag').click();
    });
    assert.equal(await page.evaluate(() => window.events.filter(event => event === 'sensor.last_reading').length), 3);
  } finally {
    await page.close();
  }
}

async function focusIdentity(browser, dark, width) {
  const page = await prepare(browser, width, dark);
  try {
    await page.evaluate(() => {
      const configs = [
        { entity: 'sensor.range', name: 'One' },
        { entity: 'sensor.range', name: 'Two' },
      ];
      const config = { ...window.baseConfig, battery_kwh: 45, consumption_tiles: configs };
      const card = window.makeCard('chery-car-card', config);
      const root = card.shadowRoot;
      const requireThat = (condition, message) => { if (!condition) throw Error(message); };
      const range = root.querySelector('.big');
      range.focus();
      window.hass = {
        ...window.hass,
        states: {
          ...window.hass.states,
          'binary_sensor.charging': { state: 'on' },
          'sensor.range': { state: '211', attributes: { unit_of_measurement: 'km' } },
        },
      };
      card.hass = window.hass;
      const gain = root.querySelector('[data-focus-key="range-added"]');
      requireThat(gain?.dataset.e === range.dataset.e, 'charging tile and range should share the same entity');
      requireThat(!range.isConnected && root.activeElement === root.querySelector('.big'), 'focus should return to replacement range');
      gain.focus();
      window.setState('binary_sensor.charging', 'off');
      requireThat(!gain.isConnected && !root.activeElement, 'no equivalent exists for the removed charging tile');

      const tiles = () => [...root.querySelectorAll('.consumption-tiles .tile')];
      const second = tiles()[1];
      second.focus();
      card.setConfig({ ...config, consumption_tiles: [...configs].reverse() });
      requireThat(!second.isConnected && root.activeElement === tiles()[0], 'reordered tile must retain its logical identity');

      const other = window.makeCard('chery-condition-card');
      const external = other.shadowRoot.querySelector('.value');
      external.focus();
      window.setState('sensor.range', '195');
      requireThat(other.shadowRoot.activeElement === external && !root.activeElement, 'another card should keep focus');
    });
  } finally {
    await page.close();
  }
}

async function sunroof(browser, dark, width, model) {
  const page = await prepare(browser, width, dark);
  try {
    await page.evaluate(({ types, model }) => {
      const requireThat = (condition, message) => { if (!condition) throw Error(model + ': ' + message); };
      const entity = 'cover.sunroof';
      window.setState(entity, 'closed');
      const config = { vehicle_model: model, entities: { ...window.baseConfig.entities, doors: 'binary_sensor.door', sunroof: entity } };
      const [condition, car] = types.map(type => window.makeCard(type, config).shadowRoot);
      const events = [];
      document.addEventListener('hass-more-info', event => events.push(event.detail.entityId));
      const count = (root, selector) => root.querySelectorAll(selector).length;
      const art = types.map(window.art);
      let removals = 0;
      const observers = types.map((type, i) => {
        const observer = new MutationObserver(records => { removals += records.filter(row => [...row.removedNodes].includes(art[i])).length; });
        observer.observe(window.art(type).parentNode, { childList: true });
        return observer;
      });
      const check = (state, open) => {
        const tyre = condition.querySelector('.tyre'), range = car.querySelector('.nums');
        window.setState(entity, state);
        requireThat(count(condition, '.roof-marker') === Number(open), state + ' marker');
        requireThat(count(condition, '[data-focus-key="summary-sunroof"]') === 1, state + ' summary');
        requireThat(count(car, '[data-focus-key="sunroof"]') === Number(open), state + ' warning');
        requireThat(types.every((type, i) => window.art(type) === art[i]), state + ' replaced the artwork');
        requireThat(condition.querySelector('.tyre') === tyre && car.querySelector('.nums') === range, state + ' replaced another region');
      };
      for (let i = 0; i < 5; i++) {
        for (const [state, open] of [['opening', true], ['open', true], ['closing', true], ['closed', false], ['unavailable', false]]) check(state, open);
      }

      check('open', true);
      const marker = condition.querySelector('.roof-marker');
      const box = marker.getBoundingClientRect(), roof = window.art(types[0]).getBoundingClientRect();
      requireThat(box.left > roof.left && box.right < roof.right && box.top > roof.top && box.bottom < roof.bottom, 'marker is outside the car');
      marker.focus();
      check('closing', true);
      window.setState('binary_sensor.door', 'on');
      window.setState('sensor.tyre', '2.1');
      requireThat(condition.activeElement === marker, 'unrelated updates moved the focus');
      marker.click();
      const warning = car.querySelector('[data-focus-key="sunroof"]');
      warning.focus();
      window.setState('binary_sensor.door', 'off');
      requireThat(!warning.isConnected && car.activeElement === car.querySelector('[data-focus-key="sunroof"]'), 'warning lost the focus');
      car.activeElement.click();
      requireThat(events.join() === [entity, entity].join(), 'actions should open the sunroof');
      check('closed', false);
      requireThat(!condition.querySelector('[data-focus-key="summary-sunroof"].warning'), 'closed sunroof still warns');
      observers.forEach((observer, i) => { removals += observer.takeRecords().filter(row => [...row.removedNodes].includes(art[i])).length; });
      requireThat(removals === 0, 'artwork was removed');
    }, { types, model });
  } finally {
    await page.close();
  }
}

async function paintRetry(browser, dark, width, type) {
  const page = await prepare(browser, width, dark);
  try {
    await page.evaluate(type => {
      const decode = HTMLImageElement.prototype.decode;
      window.attempts = 0;
      HTMLImageElement.prototype.decode = function() {
        if (this.hasAttribute('data-artwork') && ++window.attempts === 1) {
          return Promise.reject(Error('Synthetic temporary decode error'));
        }
        return decode.call(this);
      };
      window.makeCard(type, { vehicle_model: 'jaecoo_j5_ev', vehicle_colour: 'custom', custom_colour: '#355581' });
    }, type);
    await page.clock.runFor(499);
    await page.evaluate(() => {
      for (let i = 0; i < 10; i++) {
        window.setState('sensor.battery', String(60 + i));
        window.setState('sensor.tyre', String(2 + i / 10));
      }
    });
    assert.equal(await page.evaluate(() => window.attempts), 1);
    assert.match(await page.evaluate(type => window.art(type).src, type), /^data:image\/webp/);
    await page.clock.runFor(1);
    await painted(page, type);
    assert.equal(await page.evaluate(() => window.attempts), 2);
  } finally {
    await page.close();
  }
}

async function artwork(browser, type, model, dark, width) {
  const page = await prepare(browser, width, dark);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.evaluate(({ type, model }) => {
      window.config = { ...window.baseConfig, vehicle_model: model, vehicle_colour: 'original' };
      window.card = window.makeCard(type, window.config);
      window.configure = delta => { window.config = { ...window.config, ...delta }; window.card.setConfig(window.config); };
      window.originalDay = window.art(type).src;
      const defaultColour = model === 'chery_q_ev' && type === 'chery-car-card' ? 'cream' : 'white';
      for (const vehicle_colour of [undefined, defaultColour, 'original']) {
        window.configure({ vehicle_colour });
        const image = window.art(type);
        if (image.src !== window.originalDay || image.dataset.paint) throw Error('default paint must show the original image');
      }
      window.paints = 0;
      const put = CanvasRenderingContext2D.prototype.putImageData;
      CanvasRenderingContext2D.prototype.putImageData = function(...args) { window.paints++; return put.apply(this, args); };
      window.configure({ vehicle_colour: 'custom', custom_colour: '#163d75' });
    }, { type, model });
    await painted(page, type);
    await page.evaluate(type => {
      window.dayImage = window.art(type);
      window.dayResult = window.dayImage instanceof HTMLCanvasElement ? window.dayImage.toDataURL() : window.dayImage.src;
      window.setState('sensor.battery', '71');
      window.setState('sensor.tyre', '2.0');
      if (window.art(type) !== window.dayImage || window.paints !== 1) throw Error('sensor update replaced or repainted image');
      window.configure({ vehicle_colour: 'original' });
      if (window.art(type).src !== window.originalDay) throw Error('original artwork not restored');
      window.configure({ vehicle_colour: 'custom' });
      const node = window.art(type);
      const cached = node instanceof HTMLCanvasElement ? node.toDataURL() : node.src;
      if (cached !== window.dayResult || window.paints !== 1) throw Error('cached result not reused synchronously');
      window.setState('sun.sun', 'below_horizon');
    }, type);
    await painted(page, type);
    const nightDistinct = await page.evaluate(type => {
      const art = window.art(type);
      return (art instanceof HTMLCanvasElement ? art.toDataURL() : art.src) !== window.dayResult;
    }, type);
    assert.equal(nightDistinct, true, model + ' night lighting');
    if (type === types[0]) {
      await page.evaluate(() => window.configure({ background: 'studio' }));
      await painted(page, type);
      assert.equal(await page.locator(type).locator('.scene.studio').count(), 1);
      assert.equal(await page.evaluate(type => window.art(type).src === window.dayResult && window.paints === 2, type), true);
    }

    // Hold only display-image decode promises. Deliver the newest request first
    // and deliberately finish an older request after the correct paint is visible.
    await page.evaluate(() => {
      const decode = window.originalDecode = HTMLImageElement.prototype.decode;
      window.releases = [];
      HTMLImageElement.prototype.decode = function() {
        if (!this.hasAttribute('data-artwork')) return decode.call(this);
        return new Promise((resolve, reject) => window.releases.push({
          release: () => decode.call(this).then(resolve, reject), reject,
        }));
      };
      const other = window.config.vehicle_model === 'omoda_e5' ? 'chery_q_ev' : 'omoda_e5';
      window.configure({ vehicle_model: other, custom_colour: '#892736' });
      window.setState('sun.sun', 'above_horizon');
      window.configure({ background: 'auto', vehicle_model: window.config.vehicle_model, custom_colour: '#805612' });
      if (window.releases.length < 2) throw Error('expected overlapping decodes');
      window.releases.at(-1).release();
    });
    await painted(page, type);
    await page.evaluate(async type => {
      const newest = window.art(type);
      const count = window.paints;
      await Promise.all(window.releases.slice(0, -1).map(handle => handle.release()));
      if (window.art(type) !== newest || window.paints !== count) throw Error('late paint overwrote latest selection');
      window.configure({ custom_colour: '#442588' });
      window.card.remove();
      await window.releases.at(-1).release();
      if (window.paints !== count) throw Error('disconnected card generated paint');
      document.body.append(window.card);
      window.releases.at(-1).reject(Error('Synthetic decode error'));
    }, type);
    await page.evaluate(async type => {
      await Promise.resolve();
      if (!window.art(type).src.startsWith('data:image/webp')) throw Error('failed paint did not keep original image');
      window.configure({ custom_colour: '#3a6245' });
      window.releases.at(-1).release();
    }, type);
    await painted(page, type);
    await page.evaluate(type => {
      HTMLImageElement.prototype.decode = window.originalDecode;
      window.reference = window.makeCard(type, window.config);
    }, type);
    await page.waitForFunction(() => {
      const node = window.reference.shadowRoot.querySelector('.car,.hero [data-artwork]');
      return node instanceof HTMLCanvasElement || node?.src?.startsWith('data:image/png') && node.complete;
    }, null, { polling: 30 });
    assert.equal(await page.evaluate(type => {
      const rendered = node => node instanceof HTMLCanvasElement ? node.toDataURL() : node.src;
      return rendered(window.art(type)) === rendered(window.reference.shadowRoot.querySelector('.car,.hero [data-artwork]'));
    }, type), true, 'final paint must match a fresh render of the same model, scene and colour');
    await page.evaluate(() => window.reference.remove());
    assert.deepEqual(errors, []);
    assert.ok(await page.locator(type).locator('ha-card').evaluate(node => node.scrollWidth <= node.clientWidth + 1));
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' });
  try {
    for (const [dark, width] of [[true, 280], [false, 680]]) {
      await diagnostics(browser, dark, width);
      await focusIdentity(browser, dark, width);
      for (const model of models) await sunroof(browser, dark, width, model);
      for (const type of types) await paintRetry(browser, dark, width, type);
      for (const model of models) for (const type of types) await artwork(browser, type, model, dark, width);
      console.log(`${width}px ${dark ? 'dark' : 'light'}: diagnostics, focus, sunroof, lifecycle, layout and all three vehicle packs passed`);
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
