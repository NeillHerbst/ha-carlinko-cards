// Shared sensor interpretations. Cards decide what to do with each result.
const vehicleStates = (() => {
  const normalise = value => String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  const unknown = new Set(['', 'unknown', 'unavailable', 'none', 'null']);
  const defaults = {
    ignition_on:'on, true, 1, ready, hv ready, hv_ready, running, driving, active',
    ignition_off:'off, false, 0, not ready, not_ready, parked, inactive, stopped',
    charging_on:'on, true, 1, charging, active, ac charging, dc charging, ac_charging, dc_charging, charging_ac, charging_dc, charging ac, charging dc, hot_charging',
    charging_off:'off, false, 0, not charging, not_charging, notcharging, idle, stopped, complete, completed, charged, plugged in, plugged_in, plugged, connected, disconnected, awaiting charge, waiting, paused, charge_complete, charge_canceled, charge_cancelled, charging_complete, canceled, cancelled, stop_charging'};
  const keys = Object.keys(defaults);
  const list = value => String(value ?? '').split(',').map(normalise).filter(state => !unknown.has(state));
  function values(config, key) {
    const base = Object.hasOwn(config, key) ? config[key] : defaults[key];
    return [...new Set([...list(base), ...list(config[key + '_extra'])])].sort();
  }
  function interpret(kind, config = {}) {
    const on = new Set(values(config, kind + '_on'));
    const off = new Set(values(config, kind + '_off'));
    return value => {
      const state = normalise(value);
      return on.has(state) === off.has(state) ? null : on.has(state);
    };
  }

  const stateNames = {
    ignition_on: 'Ignition Active States', ignition_off: 'Ignition Inactive States',
    charging_on: 'Charging Active States', charging_off: 'Charging Inactive States'
  };
  const editorFields = [
    ...keys.map(key => ({name:key + '_extra', label:'Additional ' + stateNames[key], selector:{text:{}}})),
    ...keys.map(key => ({name:key, label:stateNames[key] + ' (Legacy Replacement)', selector:{text:{}}}))
  ];
  const editorHelp = 'Enter comma-separated values to extend built-in CarLinko compatibility. Legacy replacement fields replace the built-in list. A state in both lists is treated as unknown.';
  const editorMarkup = '<p>'+editorHelp+'</p><p data-state-conflicts role="status" hidden></p>'+
    '<button type="button" data-reset-state hidden>Restore Built-in State Lists</button>'+
    '<p>'+keys.map(key=>'<strong>'+stateNames[key]+'</strong> '+defaults[key]).join('<br>')+'</p>';
  function updateEditor(editor, config) {
    const status = editor.shadowRoot.querySelector('[data-state-conflicts]');
    const reset = editor.shadowRoot.querySelector('[data-reset-state]');
    if (status) {
      const conflicts = ['ignition','charging'].flatMap(kind => {
        const off = values(config,kind+'_off');
        return values(config,kind+'_on').filter(state => off.includes(state)).map(state => kind+' '+state);
      });
      const text = conflicts.length ? 'Conflicting states treated as unknown: '+conflicts.join(', ') : '';
      if (status.textContent !== text) status.textContent = text;
      status.hidden = !text;
    }
    if (reset) {
      reset.hidden = !keys.some(key => Object.hasOwn(config,key));
      reset.onclick = () => {
        const next = {...config};
        for (const key of keys) delete next[key];
        editor.emitConfig(next);
      };
    }
  }

  function signature(config) {
    return keys.map(key=>values(config,key));
  }
  function isStateSetting(key) {
    return keys.includes(key.replace(/_extra$/, ''));
  }

  const complete = value => ['charge_complete','charging_complete','complete','completed','charged'].includes(normalise(value));
  const readiness = value => ['ready','hv ready','hv_ready','not ready','not_ready'].includes(normalise(value))
    ? interpret('ignition')(value) : null;

  function location(entity, id, onMeansHome = true) {
    const state = normalise(entity?.state);
    if (unknown.has(state)) return 'unknown';
    if (state === 'home') return 'home';
    if (state === 'away' || state === 'not_home' || state === 'not home') return 'away';
    if (!id?.startsWith('device_tracker.') && (state === 'on' || state === 'off')) {
      return (state === 'on') === onMeansHome ? 'home' : 'away';
    }
    return id?.startsWith('device_tracker.') ? 'away' : 'unknown';
  }

  function climate(entity, id = entity?.entity_id) {
    const state = normalise(entity?.state), action = normalise(entity?.attributes?.hvac_action);
    if (unknown.has(state)) return null;
    const inactive = ['off','idle','on_hold','false','0','inactive','stopped'];
    if (inactive.includes(state) || ['idle','off'].includes(action)) return false;
    const actions = ['heating','cooling','drying','fan','defrosting','preheating'];
    if (actions.includes(action)) return true;
    if (['on','true','1','active','running',...actions].includes(state)) return true;
    if (id?.startsWith('climate.') && ['auto','heat_cool','heat','cool','dry','fan_only'].includes(state)) return true;
    return null;
  }

  return {defaults, keys, values, interpret, signature, isStateSetting, editorFields, editorMarkup, updateEditor, complete, readiness, location, climate};
})();

// True until the opening reports that it is closed, false when closed, null when unknown.
function vehicleOpenState(state) {
  const value = String(state ?? '').trim().toLowerCase();
  if (['on', 'open', 'opening', 'closing', 'ajar', 'vent', 'tilted', 'unlocked'].includes(value)) return true;
  return ['off', 'closed', 'locked'].includes(value) ? false : null;
}

// True when unlocked, false when locked, null when unknown.
function vehicleUnlockedState(state) {
  const value = String(state ?? '').trim().toLowerCase();
  if (['on', 'unlocked', 'unlocking', 'open', 'opening'].includes(value)) return true;
  return ['off', 'locked', 'locking'].includes(value) ? false : null;
}

function vehicleClimateState(entity, id) {
  return vehicleStates.climate(entity, id);
}
