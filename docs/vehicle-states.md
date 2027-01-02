# Vehicle state interpretation

All five cards share device-scoped entity discovery. The Vehicle and Condition cards share interpretations for location, openings, lock and climate. The Vehicle Card and all three trip cards also share the active and inactive state lists below. The trip cards apply those lists to Recorder readings. They use movement to confirm trips and share raw history when the entity mappings and history coverage match. Different effective state lists produce separate reconstructions.

## Charging and readiness discovery

The trip cards prefer a detailed charging sensor within the selected vehicle, with aliases `charging_status`, `charging_state`, `charge_status` and `charge_state`. A detailed entity ID can match when its translation key is missing or unrecognised. If no detailed sensor matches, discovery can use a compatible `charging` or `is_charging` entity. Equal matches require a manual choice. Use a Recorder entity that reports active charging when your integration exposes both activity and connection. The Vehicle Card maps the detailed state, connector, cable and binary charging readings separately.

Manual overrides, including explicit null, take precedence. For ignition, the cards accept sensor, binary sensor and switch entities with aliases `ignition`, `ignition_state`, `ignition_status`, `hv_ready`, `vehicle_ready`, `ready` or `power_state`. The Vehicle Card's legacy `hv_state` mapping can supply a readiness state when ignition is unknown. The trip cards do not infer ignition from a generic HV system state.

The Vehicle Card gives an explicit inactive charging reading or an eligible idle AC wallbox veto priority over active readings. If no veto applies, a recognised active reading indicates charging. When both state readings are unknown, the optional power fallback can supply a result. Cable connection and connector type remain separate from charging activity. Home-only wallbox readings require confirmed home location. Recorder reconstruction does not use live wallbox readings.

## Custom sensor values

Open **Advanced State Interpretation** in the Vehicle Card or any trip card. Add comma-separated values if your integration uses states outside the built-in lists.

```yaml
ignition_on_extra: drive_ready
ignition_off_extra: vehicle_sleep
charging_on_extra: relay_closed
charging_off_extra: relay_open, session_over
```

Entries are case-insensitive. Blank and duplicate entries have no effect. A value in both effective lists remains unknown and appears as a conflict in the editor. Empty, `unknown`, `unavailable`, `none` and `null` always remain unknown.

The legacy `ignition_on`, `ignition_off`, `charging_on` and `charging_off` keys replace their respective default lists. An explicitly empty legacy list disables that list before extras are applied. Use **Restore Built-in State Lists** to remove the four legacy replacement keys and keep your additional values.

## Built-in lists

- ignition on uses `on`, `true`, `1`, `ready`, `hv ready`, `hv_ready`, `running`, `driving`, `active`.

- ignition off uses `off`, `false`, `0`, `not ready`, `not_ready`, `parked`, `inactive`, `stopped`.

- charging on uses `on`, `true`, `1`, `charging`, `active`, `ac charging`, `dc charging`, `ac_charging`, `dc_charging`, `charging_ac`, `charging_dc`, `charging ac`, `charging dc`, `hot_charging`.

- charging off uses `off`, `false`, `0`, `not charging`, `not_charging`, `notcharging`, `idle`, `stopped`, `complete`, `completed`, `charged`, `plugged in`, `plugged_in`, `plugged`, `connected`, `disconnected`, `awaiting charge`, `waiting`, `paused`, `charge_complete`, `charge_canceled`, `charge_cancelled`, `charging_complete`, `canceled`, `cancelled`, `stop_charging`.

## Integration evidence

At upstream commit [062c318](https://github.com/jebentancour/ha-carlinko/tree/062c31873c472f577c703e8f6850288165c15b80), `blob.py` and `sensor.py` define detailed values `idle`, `charging`, `charge_complete`, `charge_canceled`, `hot_charging` and `stop_charging`. The connector is separate and uses `disconnected`, `ac_slow` and `dc_fast`. The legacy binary charging entity derives from connector presence. `binary_sensor.py` exposes `ignition`, the BLE `at_home` sensor and `ac_compressor`. The native climate entity uses translation key `ac` and reports HVAC modes. The integration has no `hv_state` entity. Its cover data distinguishes partially open window and sunroof positions, which Home Assistant can expose through cover state and position.

The remaining aliases are compatibility values. Generic transitional strings such as `stopping`, `scheduled` and `preparing` remain unknown unless configured. The integration-specific `stop_charging` is classified as inactive because upstream treats only `charging` and `hot_charging` as active.
