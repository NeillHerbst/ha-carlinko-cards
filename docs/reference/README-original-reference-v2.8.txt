CARLINKO VEHICLE CARD — version 2.8 (27 December 2026)
Original Chery car card expanded for configurable vehicle telemetry.
No dependency on TripPulse or any other analytics integration. All readings
are ordinary Home Assistant entities. The card does not poll the vehicle.

ABOUT THIS RELEASE
This is a community enhancement of the original Chery car card. Credit for
the original card design and the ten embedded cream Chery Q pictures remains
with the original author. The original card type and images are retained.
Shared as-is, with no support promised.

PACKAGE CONTENTS
- chery-car-card.js: full custom card (all ten images embedded).
- car-figures.yaml: optional native figures-only dashboard alternative.
- README.txt: installation, configuration, and release history.

RELEASE HISTORY / WHAT CHANGED FROM THE ORIGINAL
2.8 — Home Assistant colour wheel
  - Custom paint uses the same colour wheel as the RGB light controls.
  - Brightness adjusts the shade. Clear Custom Colour restores the previous
    preset, including after saving and reopening. Older custom configurations
    without a saved preset return to Cream / Beige.
  - No light entity is required. The editor never changes an actual light.

2.7 — South African Chery Q colours
  - Cream / Beige, Purple (Lavender), Silver and White appear first.
  - The cream preset retains its original image and YAML key.
  - Grey, Black, Blue, Green and Custom remain available as extra choices.
  - The purple shade (#99839F) is an illustrative match to Chery's photo.
    It is not a manufacturer paint code.
    https://www.chery.co.za/models/chery-q
    https://www.cheryladysmith.com/assets/Chery-Q-Specsheet.pdf (page 16)

2.6 — Dynamic vehicle colours
  - Pick a paint colour under Appearance. Cream keeps the original images.
  - All ten built-in scenes support presets and a custom colour picker.
  - Colour is applied locally in the browser. The card caches the current
    scene to avoid recalculating paint on each sensor update.

2.5 — Tile alignment and spacing
  - Balanced vertical padding on charging, consumption and other custom tiles.
  - Removed the always-reserved two-line label height; values and units sit
    closer to the centre. Labels can still wrap to two lines.

2.4 — Distinct vehicle state colours
  - Green for charging (pulsating) and charge complete (static).
  - Purple for plugged in without active charging; blue for driving;
    teal for ready/stationary; grey for parked; amber for unknown readings.
  - Home/Away does not affect dot colour.

2.3 — Charging state and statistics
  - Distinguishes actively charging, plugged in but idle, completed charging,
    and unknown charging status. Uses the binary sensor, connector, detailed
    charging status and optional eligible AC wallbox power for verification.
  - The connected car image remains visible while plugged in; only active
    charging displays the statistics and animated battery bar.
  - Charging tiles match the consumption label/value/unit style.
  - Optional labels for Range Added, Ready at, and Energy Charged.
  - Consistent capitalization of built-in labels; custom labels are preserved.
  - Charging power and range-gain estimation formulas retained.

2.2 — Improved graphical configuration
  - Related settings grouped into collapsible sections, including sensor
    overrides, charging, appearance and diagnostics.
  - Configuration fields adapt to the selected range or charging method.
  - Hidden settings are preserved when switching modes.

2.1 — Custom consumption display
  - Select, reorder and label the consumption sensors shown on the card,
    independently of the sensor used to calculate range and charging gain.
  - Configurable precision and section heading; units displayed separately.
  - Existing consumption tiles retain automatic grouping.

2.0 — Integration-independent telemetry and range
  - Improved CarLinko device and entity discovery, focusing on Jebentancour's
    integration, with aliases and manual overrides for other integrations.
  - OEM, external sensor, consumption-based and fixed range estimation, with
    optional OEM fallback; remaining energy from a sensor or usable capacity.
  - Optional TripPulse or other Home Assistant statistics entities, without
    a dependency on those integrations or any hard-coded entity IDs.
  - BLE Home/Away support and optional custom location entity.
  - Configurable charging power source, wallbox scope, target and efficiency;
    metric/imperial units and improved unavailable-reading handling.
  - Graphical configuration editor, optional diagnostic readings, custom
    images and tile settings. Preserves original pictures and card type.

INSTALL / UPGRADE
1. Copy chery-car-card.js into Home Assistant's config/www/ directory.
   If www does not exist, create it and restart Home Assistant once.
2. Settings > Dashboards > Resources: add or update the JavaScript module URL:
   /local/chery-car-card.js?v=2.8
   Resource type: JavaScript module. If Resources is hidden, enable
   Advanced mode in your Home Assistant profile.
   If an old resource exists, edit it rather than adding a duplicate.
3. Reload HA/browser (clear cached resource if necessary).
4. Add a Manual card with the YAML below, or choose CarLinko Vehicle Card
   in the card picker. A graphical editor offers core options.

type: custom:chery-car-card

The registered card type and filename are unchanged for existing dashboards.
With one detected CarLinko device the card uses that device. With multiple,
select the device explicitly. Never mixes readings from different vehicles.
Primary compatibility: jebentancour/ha-carlinko (verified translation keys).
Other CarLinko variants can use supported aliases or manual entity overrides.

TILE SPACING (NEW IN 2.5)
Charging and consumption tiles now use balanced vertical padding, a compact
label row and centered values/units. Multi-line labels can still wrap.

STATUS DOT COLOURS (NEW IN 2.4)
  Charging:                    Green  #22b455 (pulsating)
  Charge Complete:             Green  #22b455 (static)
  Plugged In, Not Charging:    Purple #a78bfa
  On the Road:                 Blue   #3d94f2
  Ready, Stationary:           Teal   #2dd4bf
  Parked:                      Grey   #aab6c4
  Unknown or Unavailable:      Amber  #ebae57
Only active charging pulsates. Home/Away does not change the status colour.
This release changed the dot colours only; state detection was unchanged.

CONFIGURATION EDITOR (NEW IN 2.2)
Vehicle selection is always visible. Range estimation starts expanded;
Consumption display, Charging settings, Appearance, Sensor overrides and
Diagnostics are collapsed by default. Open only the sections you need.
Sensor overrides indicates how many fields in that section are configured.
Range fields adapt to the calculation method; charging fields adapt to
the selected power source, external meter, and optional current estimate.
Usable battery capacity and consumption source remain accessible for range
and charging gain even when using an external range.
Switching methods or collapsing a section does not erase hidden settings.
The V2.1 YAML keys remain compatible. Home Assistant continues to manage
the live preview. The consumption tile editor remains
available under Consumption display.

EXAMPLE CONFIGURATION
All entity IDs here are examples; select your own in the graphical or YAML
editor. No specific third-party integration is required:

type: custom:chery-car-card
device: YOUR_HA_DEVICE_ID                 # omit if one discovered vehicle
range_method: external
range_entity: sensor.my_estimated_range
battery_kwh: 42.7                         # optional usable capacity; YOUR car
entities:
  consumption: sensor.my_consumption_50km
  # range: sensor.my_vehicle_range
  # charging: binary_sensor.my_car_charging
  # at_home: binary_sensor.my_car_at_home
  # connector: sensor.my_car_charging_connector
charger_power: sensor.my_wallbox_power
charger_scope: home
power_source: auto
charging_efficiency: 0.88
target_soc: 100
show_energy: true
show_diagnostics: true
consumption_heading: Consumption
consumption_tiles:
  - entity: sensor.my_consumption_50km
    name: 50 km
    decimals: 1
  - entity: sensor.my_consumption_last_7_days
    name: 7 days
    decimals: 1
  - entity: sensor.my_consumption_last_30_days
    name: 30 days
    decimals: 1
tiles:
  - entity: sensor.my_odometer
    name: Odometer
    icon: mdi:counter

RANGE & UNITS
range_method: vehicle | external | consumption | fixed
- vehicle: OEM range from entities.range (default).
- external: range_entity is any range sensor. The original OEM range remains
  visible separately unless show_oem_range: false.
- consumption: entities.consumption + remaining energy. The latter comes
  from entities.energy_left or usable battery_kwh multiplied by SOC.
  Optional fixed_consumption (kWh/100 km) is a fallback for invalid or missing
  consumption. Requires valid remaining energy. No historical calculations.
- fixed: full_range_km * SOC / 100.
Legacy full_range_km still selects fixed mode if range_method is omitted.
When an alternate range is missing, fall back to OEM (labelled), unless
range_fallback: false. Zero is valid for battery, range and energy.
distance_unit: auto | km | mi. Auto uses the selected range sensor if it is
in miles, otherwise uses km. Internally converts km, mi, m, Wh, kWh, W, kW,
minutes/seconds/hours/days and common electricity consumption units
(kWh/100 km, Wh/km, km/kWh and their mile equivalents).
Unsupported/missing calculation units are not guessed. Custom tiles display
the original unit. The card no longer assumes 42.7 kWh for arbitrary cars.

CONSUMPTION DISPLAY (NEW IN 2.1)
The calculation source (entities.consumption) is independent from the
displayed consumption tiles. Choose any sensor for range and charging gain,
and any number of sensors to display, in your preferred order.
Open the graphical editor's Consumption display section, choose Customize
consumption tiles, then add/remove/reorder readings and edit each label and
decimal precision. The automatic mode preserves prior configurations:
it groups the primary consumption and legacy tiles with consumption units
into one section. Customize copies those entries into an explicit list.
consumption_heading: Consumption   # empty string hides the shared heading
consumption_label: 50 km           # primary label in automatic mode
consumption_tiles: []              # explicit empty list shows none
show_consumption: false            # hide consumption section
The explicit list takes precedence over automatic consumption and legacy
consumption tiles; other non-consumption tiles continue to appear separately.
The displayed units are the actual sensor units; kWh/100km is formatted for
readability. Values and units are on separate, aligned lines. Non-consumption
custom tiles and images can still be configured with YAML.

LOCATION & STATE
Automatically discovers binary_sensor at_home (BLE home/away with Jebentancour).
on = home; off = away. Unknown/unavailable remains unknown.
location: device_tracker.my_car or a custom binary sensor overrides at_home.
location_on_means_home: false reverses on/off for the custom binary sensor.
A named zone other than home is away. A disconnected BLE proxy is not
independently interpreted as away. Moving/speed indicates driving;
ignition/HV ready alone shows Ready / Stationary.
Unknown charging or location is shown explicitly; no invented parked state.

CHARGING
Charging detection in 2.3 distinguishes connected from active charging.
An OFF binary sensor, explicit idle/stopped/completed status, or eligible
AC meter below threshold indicates not charging. A recognised active
status can confirm charging when the binary sensor is unavailable.
An OFF binary sensor is never overridden by a high meter reading.
verify_charging_with_meter: true (default) uses a configured, scoped,
valid non-negative AC wallbox power measurement below charging_threshold_kw
to veto a false charging indication. Disable it in Charging settings if
your meter is not reliable; unavailable/negative values are not zero.
DC charging and an out-of-scope home meter are excluded. Charging may be
temporarily shown as inactive during a brief low-power interval; adjust
the configurable threshold if necessary. No additional polling or history.
  entities:
    charging: binary_sensor.my_car_charging
    connector: sensor.my_car_charging_connector
    charging_status: sensor.my_car_charging_status
    # plugged_in: binary_sensor.my_car_plugged_in
When the connector reports AC/DC and charging is off, the card shows
Plugged In · Not Charging, using a matching connected image. A confirmed
charge_complete status with a connected connector and charging off shows
Charge Complete · Plugged In. Neither waiting for solar nor completed
charging is inferred from an inactive charging sensor alone.
An optional plugged_in binary sensor can override connector-based presence.
Unknown charging status is explicitly labelled, even if connected.
Charging power, charging gain, ETA and animated bar remain active only
while charging. A disconnected connector returns to the parked image.
Jebentancour connector states ac_slow and dc_fast are supported. Away does
not mean DC; high power alone does not classify AC/DC.
charging_power_fallback: false (default); optionally true to infer charging
from power ONLY if neither the binary sensor nor detailed status decides it.
charging_threshold_kw: 0.3 (default).
charger_scope: home (default, requires confirmed home location) or any
(use only for a meter applicable at any location). External AC wallbox
readings are never used for confirmed DC charging.
power_source:
  auto      = eligible external meter, vehicle power, estimated battery power
  vehicle   = vehicle power only
  external  = eligible external meter only
  estimated = SOC, usable energy capacity, target SOC, remaining time
External wall power converted to battery power using charging_efficiency
(default 0.88). Power label distinguishes wall, vehicle and estimated power.
charge_target: sensor.my_target_soc (optional percent sensor)
target_soc: 100 (default if target sensor unavailable)
volts, amps: optional measured voltage/current. If amps is absent,
derive_amps: true explicitly enables a single-phase current approximation.
charged: cumulative energy for the current eligible charging session.
Charging time must be valid and under 48h. Missing readings aren't zero.

CHARGING STATISTICS LABELS (NEW IN 2.3)
Charging tiles remain above the range and battery bar. They share the
consumption tiles' label/value/unit hierarchy, with the green charging tint.
The power overlay and power estimation formulas are unchanged from V2.2. Default labels and
their optional overrides are available in Charging settings or YAML:
  labels:
    charging_gain: Range Added
    charge_complete: Ready at
    charged: Energy Charged
Clear a label in the editor to restore its default. Built-in card labels
use consistent title capitalization; custom labels retain their spelling.
The range gain unit is km/h or mi/h and the time is marked Estimated.
The figures-only alternative uses its own optional label variables.

VEHICLE COLOUR
Edit the card, expand Appearance and choose Vehicle Colour. Select Custom
to open the HA light colour wheel. Drag to preview the swatch and release
to update the car. Use Brightness for lighter or darker shades. Save the card
to keep the selection. Clear Custom Colour removes the custom hex and returns
to the last preset. Selecting a preset directly also clears the custom hex.
The optional colour_preset key remembers the previous selection while Custom
is active. Old custom colours remain compatible. If the wheel cannot load in
your HA frontend, the standard dropdown and clear action remain available.

YAML example for a preset

type: custom:chery-car-card
vehicle_colour: purple

Available values are cream, purple, silver, white, grey, black, blue, green and custom.
For custom paint use a quoted six-digit hex colour, including the # sign.

type: custom:chery-car-card
vehicle_colour: custom
custom_colour: "#B32948"

The mask follows the built-in Chery Q bodywork. The original pictures remain
embedded. Local replacement images and the native YAML card are unaffected.
Scene lighting changes the apparent colour. Small traces of the original
finish can remain around trim, highlights and cables. Colours are illustrative.
An invalid custom hex value falls back to blue. An unknown preset uses cream.
The comparison JPEG is for reference only and does not need to be installed.

IMAGES & SECTIONS
Built-in original cream Chery Q WebP images are retained unchanged.
Home parked, home AC, DC charging, moving and away parked have day/night
variants using sun.sun. Unknown location/connector and public AC charging
use a neutral header, unless a matching custom image is provided.
For other vehicle models choose image_pack: none (or show_image: false).
To supply other local images, use:
  image_pack: none
  images:
    default: /local/my_car/parked.webp
    car-day: /local/my_car/home.webp
    public-ac-day: /local/my_car/public-ac.webp
    public-ac-night: /local/my_car/public-ac-night.webp
    fast-day: /local/my_car/dc.webp
    road-day: /local/my_car/driving.webp
Only local /local/ or /media/ URLs are accepted; no external image requests.
show_image, show_charging, show_condition, show_tiles, show_controls,
show_consumption, show_oem_range default true.
show_energy, show_diagnostics default false.
stale_after_minutes: 0 (disabled); choose a threshold suited to your
vehicle reporting cadence. Uses CarLinko last_reading, not unchanged SOC.
Stale warning is informational: readings are not replaced with zero.

MANUAL ENTITY OVERRIDES
Use entities: battery, range, consumption, energy_left, charge_power,
charge_remaining, charging, connector, charging_status, plugged_in, at_home, speed, moving, ignition,
hv_state, odometer, last_reading, lock, boot, air_con.
doors and windows accept a list of entity IDs. null disables auto-discovery
for an individual entity (YAML). External options may be set at top level
or under entities. An existing location override takes precedence.
message: input_text.my_message
toggle: input_boolean.my_switch
toggle_name: Fill up for a trip
The original toggle and more-info interactions are retained. Dedicated
lock/climate/charge control buttons and additional graphical image packs
are not included in this release. Non-consumption custom tiles and image maps use YAML.

NATIVE FIGURES-ONLY ALTERNATIVE
Paste car-figures.yaml into a Manual card. No JavaScript needed.
Edit the entity variables, range_method, and capacity/consumption settings
as applicable; also change the bottom tile entity. This native alternative
does not auto-discover entities or support the full graphical card options.
Use a recent HA version for the bar-gauge feature (remove the features
block if unsupported).

UPGRADE AND VALIDATION NOTES
For upgrades from earlier 2.x releases, replace the JavaScript and refresh
the resource URL. Existing card configurations remain compatible; verify
entity selections if upgrading from the original card. There is no need
to install the native YAML alternative when using the JavaScript card.
The JavaScript card contains its own images and does not load external
image assets or send telemetry to a third-party service.

Development checks: V2.4 passed 22 automated state/charging/configuration
checks. V2.5 changes only tile CSS and the version header; JavaScript syntax,
the unchanged logic and all ten embedded pictures were verified. Mobile
spacing and behavior against live vehicle telemetry still need confirmation.

V2.6 checks covered the 10 scenes with seven presets and a custom colour
using a local canvas renderer. Live Home Assistant mobile testing is pending.
