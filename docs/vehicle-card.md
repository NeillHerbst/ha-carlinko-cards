# Vehicle Card

Use `custom:chery-car-card`. Select a detected vehicle or use **Sensor overrides**. Select a discovered vehicle or map traction battery SOC under `entities.battery` to display the card. Supply a compatible range source for range readings. Speed or movement, ignition or HV state, location and charging inputs enable their respective status indicators. Missing readings remain unknown.

## Range and consumption

**Range estimation** supports `vehicle` (OEM), `external` (`range_entity`), `consumption` (remaining energy divided by consumption), and `fixed` (`full_range_km` scaled by SOC). Existing YAML with `full_range_km` still selects fixed mode when the method is omitted. An unavailable alternate estimate can fall back to OEM unless `range_fallback: false`. Set `distance_unit` to `auto`, `km`, or `mi`.

Consumption mode uses `entities.consumption` and `entities.energy_left`, or computes energy from usable `battery_kwh` and SOC. `fixed_consumption` in kWh/100 km can provide a fallback. **Consumption display** configures independent sensors, labels, order and decimal precision. An explicit empty `consumption_tiles` list hides the tiles. External sensors must report supported units.

## Charging and location

The charging binary sensor, connector and detailed status distinguish active charging, plugged-in idle, completion and unknown. Explicit off or idle status takes precedence over power. A scoped, valid AC wallbox reading below the threshold can veto a charging indication when meter verification is enabled. It does not apply to DC charging or an out-of-scope home meter. **Charging settings** configures power source, wallbox scope, target SOC and efficiency. Optional vehicle power and remaining time sensors can supply charging figures.

BLE `at_home` maps on to home and off to away. A custom `location` tracker or binary sensor overrides it. Set `location_on_means_home: false` to invert the custom binary sensor. Unavailable location stays unknown.

## Appearance and warnings

Set paint under **Appearance**, including a custom colour with the native Home Assistant colour wheel. Clearing it restores the saved preset. YAML uses `vehicle_colour` and quoted `custom_colour` hex. Day and night follow `sun.sun`. For another vehicle use `image_pack: none`, `show_image: false` or local replacement images under `images`. Optional lock, boot, door, window, climate and last-reading entities provide condition and stale telemetry warnings. Explicit null entity overrides disable the corresponding discovery.

See the [supplied reference](reference/README-original-reference-v2.8.txt) for legacy keys, labels and status details. Its standalone installation steps are superseded by the bundle instructions.
