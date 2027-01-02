// Vehicle entities shared by every card. Each card asks for the roles it needs.
const vehicleDiscovery = (() => {
  const positions = ['front_left', 'front_right', 'rear_left', 'rear_right'];
  const short = ['fl', 'fr', 'rl', 'rr'];
  const role = (domains, aliases, keys = []) => ({ domains, aliases, keys });
  const sensor = ['sensor'], binary = ['binary_sensor'], state = ['sensor', 'binary_sensor', 'switch'], opening = ['cover', 'binary_sensor', 'sensor'];

  // Names and domains are in order of preference.
  // aliases match a translation key, an entity ID or the end of an entity ID.
  // keys match a translation key only, because they are ambiguous in an entity ID:
  // 'battery' could be a 12 V battery, and 'range' a WLTP range.
  const detailedCharging = ['charging_status', 'charging_state', 'charge_status', 'charge_state'];
  const roles = {
    battery: role(sensor, ['battery_level', 'battery_pct', 'soc', 'battery_soc', 'state_of_charge', 'traction_battery_soc', 'battery_percentage'], ['battery']),
    range: role(sensor, ['battery_range', 'electric_range'], ['range']),
    consumption: role(sensor, [], ['consumption', 'power_consumption', 'energy_consumption']),
    energy_left: role(sensor, ['energy_left', 'remaining_energy']),
    charge_power: role(sensor, ['charge_power', 'charging_power']),
    charge_remaining: role(sensor, ['charging_remaining', 'charge_remaining', 'charging_time_remaining']),
    connector: role(sensor, ['charging_connector', 'connector_type', 'charging_type']),
    charging: role(binary, ['charging', 'is_charging']),
    charging_status: role(sensor, detailedCharging),
    // Prefers the detailed status, because a charging binary sensor can mean connected.
    charging_activity: role(state, [...detailedCharging, 'is_charging', 'charging']),
    plugged_in: role(binary, ['plugged_in', 'charging_connected']),
    at_home: role(binary, ['at_home']),
    location: role(['binary_sensor', 'device_tracker', 'sensor'], ['at_home', 'ble_at_home', 'home_away', 'location']),
    speed: role(sensor, ['speed', 'vehicle_speed', 'current_speed']),
    moving: role(binary, ['moving']),
    ignition: role(state, ['ignition', 'ignition_state', 'ignition_status', 'hv_ready', 'vehicle_ready', 'ready', 'power_state']),
    hv_state: role(sensor, ['hv_state']),
    odometer: role(sensor, ['odometer', 'total_mileage', 'total_distance', 'mileage']),
    last_reading: role(sensor, ['last_reading', 'last_update', 'last_updated']),
    lock: role(['lock', 'binary_sensor', 'sensor'], ['lock', 'door_lock', 'central_lock', 'vehicle_lock', 'lock_status']),
    boot: role(opening, ['liftgate', 'boot', 'trunk', 'tailgate', 'boot_open', 'trunk_open']),
    sunroof: role(opening, ['sunroof', 'sun_roof', 'moonroof', 'sunroof_open']),
    climate: role(['climate', 'binary_sensor', 'switch', 'sensor'], ['climate', 'ac', 'a_c', 'air_con', 'air_conditioning', 'ac_compressor']),
    voltage: role(sensor, ['volt12', '12v_battery', 'battery_12v_voltage', '12v_battery_voltage', 'auxiliary_battery_voltage', 'battery_voltage', '12v_voltage', 'aux_battery_voltage', 'low_voltage_battery', 'low_voltage_battery_voltage', 'battery_12v']),
    // Overall status only. A combined entity never stands in for a single door or window.
    doors: role(opening, ['door', 'doors', 'door_open', 'doors_open']),
    door_driver: role(opening, ['door_driver']),
    door_passenger: role(opening, ['door_passenger']),
    windows: role(opening, ['windows', 'window', 'windows_open', 'window_open'])
  };
  positions.forEach((p, i) => {
    const q = short[i], reversed = p.split('_').reverse().join('_');
    const tyre = (name, extra = []) => role(sensor, [
      'tyre_' + name + '_' + p, 'tire_' + name + '_' + p, ...extra.flatMap(x => ['tyre_' + x + '_' + p, 'tire_' + x + '_' + p]),
      p + '_tyre_' + name, p + '_tire_' + name, name + '_' + p, 'tyre_' + p + '_' + name, 'tire_' + p + '_' + name,
      'tyre_' + name + '_' + q, 'tire_' + name + '_' + q, 'tpms_' + p + '_' + name,
      'tyre_' + name + '_' + reversed, 'tire_' + name + '_' + reversed, p + '_' + name
    ]);
    roles['pressure_' + p] = tyre('pressure');
    roles['temperature_' + p] = tyre('temperature', ['temp']);
    roles['tyre_state_' + p] = role(sensor, ['tyre_' + p + '_state', 'tire_' + p + '_state', 'tyre_' + p + '_status', 'tire_' + p + '_status']);
    roles['door_' + p] = role(opening, ['door_' + p, p + '_door', 'door_' + q, 'door_' + reversed, p + '_door_open', ...(['door_driver_left', 'door_driver_right'][i] ? [['door_driver_left', 'door_driver_right'][i]] : [])]);
    roles['window_' + p] = role(opening, ['window_' + p, p + '_window', 'window_' + q, 'window_' + reversed, p + '_window_open']);
  });

  const LOW_VOLTAGE = /(^|_)(12_?v|volt12|aux|auxiliary|low_voltage|lv)(_|$)/;
  const clean = value => String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const endsWith = (name, alias) => name === alias || name.endsWith('_' + alias);
  const knownKeys = new Set(Object.values(roles).flatMap(({ keys, aliases }) => [...keys, ...aliases]));

  // Length of the most specific alias in an entity ID, so front_left_door is not also a generic door.
  function specificity({ domain, name }) {
    let longest = 0;
    for (const { domains, aliases } of Object.values(roles)) {
      if (domains.includes(domain)) for (const alias of aliases) if (alias.length > longest && endsWith(name, alias)) longest = alias.length;
    }
    return longest;
  }

  // Home Assistant replaces hass.entities when the registry changes, so parse each registry once.
  const registries = new WeakMap();
  function registry(hass) {
    const source = hass.entities || {};
    if (!registries.has(source)) {
      const devices = new Map();
      for (const [id, entry] of Object.entries(source)) {
        if (entry.disabled_by || !entry.device_id) continue;
        const entity_id = entry.entity_id || id, [domain, name] = entity_id.split('.');
        const row = { entity_id, domain, name: clean(name), key: clean(entry.translation_key), carlinko: /car[_-]?linko/i.test(entry.platform || '') };
        if (!devices.has(entry.device_id)) devices.set(entry.device_id, []);
        devices.get(entry.device_id).push(row);
      }
      registries.set(source, devices);
    }
    return registries.get(source);
  }

  function matchById(entries, name, domains, aliases) {
    const usable = entries.filter(entry => {
      if (!domains.includes(entry.domain)) return false;
      entry.specificity ??= specificity(entry);
      // A known translation key already says what the entity is, even if the user renamed its ID.
      if (knownKeys.has(entry.key)) return false;
      return name !== 'battery' || !LOW_VOLTAGE.test(entry.name);
    });
    for (const alias of aliases) {
      const found = usable.filter(entry => entry.specificity === alias.length && endsWith(entry.name, alias));
      const whole = found.filter(entry => entry.name === alias), best = whole.length ? whole : found;
      for (const domain of domains) {
        const ids = best.filter(entry => entry.domain === domain).map(entry => entry.entity_id);
        if (ids.length) return ids;
      }
    }
    return [];
  }

  // The best match, or several entity IDs when nothing tells them apart.
  function match(entries, name, domains = roles[name].domains) {
    // Other integrations can add entities to the same device. CarLinko's own come first.
    for (const pool of [entries.filter(entry => entry.carlinko), entries.filter(entry => !entry.carlinko)]) {
      const aliases = roles[name].aliases;
      const tiers = name === 'charging_activity'
        ? [[detailedCharging, detailedCharging, domains.filter(domain => domain === 'sensor')],
          [['is_charging', 'charging'], ['is_charging', 'charging'], domains]]
        : [[[...roles[name].keys, ...aliases], aliases, domains]];
      for (const [keys, names, eligible] of tiers) {
        for (const key of keys) for (const domain of eligible) {
          const ids = pool.filter(entry => entry.key === key && entry.domain === domain).map(entry => entry.entity_id);
          if (ids.length) return ids;
        }
        const ids = matchById(pool, name, eligible, names);
        if (ids.length) return ids;
      }
    }
    return [];
  }

  // CarLinko devices with a traction battery or an odometer. Without one, any device with a known entity.
  function vehicles(hass) {
    const devices = [...registry(hass)].map(([id, entries]) => [id, entries.filter(entry => entry.carlinko)]).filter(([, entries]) => entries.length);
    const having = names => devices.filter(([, entries]) => names.some(name => match(entries, name).length)).map(([id]) => id);
    const found = having(['battery', 'odometer']);
    return found.length ? found : having(Object.keys(roles));
  }

  // wanted maps each card field to a role, or to [role, ...domains] to accept fewer domains.
  // Configured entities always win, including empty ones. Equally good matches are left for the user.
  function find(hass, device, wanted, own = {}) {
    const entries = registry(hass).get(device) || [], out = {}, ambiguous = [];
    for (const [field, spec] of Object.entries(wanted)) {
      if (Object.hasOwn(own, field)) { out[field] = own[field]; continue; }
      const [name, ...domains] = [spec].flat(), ids = match(entries, name, domains.length ? domains : undefined);
      if (ids.length === 1) out[field] = ids[0];
      else if (ids.length) ambiguous.push(field);
    }
    return { out, ambiguous };
  }

  function locationOverrides(config) {
    const own = config.entities || {};
    if (Object.hasOwn(own, 'location')) return own;
    if (Object.hasOwn(config, 'location')) return { ...own, location: config.location };
    if (Object.hasOwn(own, 'at_home')) return { ...own, location: own.at_home };
    return own;
  }

  function resolve(hass, config, wanted) {
    const explicit = config.device || config.device_id, found = explicit ? [] : vehicles(hass);
    const device = explicit || (found.length === 1 ? found[0] : null);
    return { ...find(hass, device, wanted, config.entities || {}), device, multiple: found.length > 1 };
  }

  const AMBIGUOUS = ' · Multiple matches found, select manually';
  return { positions, vehicles, find, resolve, locationOverrides, AMBIGUOUS };
})();
