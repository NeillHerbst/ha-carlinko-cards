# CarLinko Cards

Three independent Home Assistant dashboard cards for EV status, condition and trips. Install one HACS dashboard resource, then configure each card separately.

[![Project code license: MIT](https://img.shields.io/badge/project%20code-MIT-blue)](LICENSE)

[Vehicle](#vehicle-card) · [Condition](#vehicle-condition-card) · [Trips](#vehicle-trips-card) · [Install](#installation) · [Examples](#configuration)

<img src="docs/screenshots/car-home.webp" width="250" alt="Vehicle parked at home"> <img src="docs/screenshots/condition-day.webp" width="250" alt="Condition driveway view"> <img src="docs/screenshots/trips-completed.webp" width="250" alt="Completed trip and recent history">

Screenshots show the current cards rendered in Chromium with fictional telemetry.

## Highlights and compatibility

- Optional CarLinko discovery and manual sensor mapping support CarLinko and other vehicle integrations. Each card has a native Home Assistant visual editor.
- The cards run in the dashboard, use local entity data and bundled artwork, and adapt to narrow layouts. There is no required backend integration or TripPulse dependency.
- The built-in scenes and top-down layout are designed for the **Chery Q EV**. The Vehicle Card accepts compatible entities from other vehicles with artwork hidden or supplied locally. Trips supports other EVs with suitable Recorder history.

## Vehicle Card

<img src="docs/screenshots/car-home.webp" width="385" alt="Daytime at home with range, consumption and warning">
<img src="docs/screenshots/car-ac.webp" width="385" alt="Active AC charging with wall power and estimated ready time">

**Scenes.** Parked at home or away, driving, ready but stationary, AC or DC charging, plugged-in idle, charge complete, and unknown charging or location each have their own status. Artwork follows the available state, location, connector and Sun entity. Some combinations, such as public AC or unknown location, use a plain header unless a matching local image is configured.

<img src="docs/screenshots/car-away-night.webp" width="385" alt="Parked away at night">
<img src="docs/screenshots/car-driving.webp" width="385" alt="Vehicle on the road">

<img src="docs/screenshots/car-idle.webp" width="385" alt="Connected to AC without active charging">
<img src="docs/screenshots/car-dc.webp" width="385" alt="DC charging showing vehicle power">

**Paint.** Choose the original cream/beige, purple/lavender, silver, white, grey, black, blue, green or a custom shade. The native colour picker and brightness control recolour the bundled bodywork while retaining scene lighting, reflections and trim. Clear Custom Colour restores the previous preset. Local replacement images keep their original colours.

<img src="docs/screenshots/car-purple.webp" width="245" alt="Lavender preset">
<img src="docs/screenshots/car-blue.webp" width="245" alt="Blue preset">

<img src="docs/screenshots/car-custom.webp" width="245" alt="Custom green paint">

**Battery and range.** See SOC, a battery bar, optional remaining kWh and optional OEM comparison. Choose km or mi. Range can come from a vehicle sensor, an external distance estimate, remaining kWh divided by consumption, or SOC scaled by a configured full-battery distance. Alternative methods can fall back to the OEM sensor.

**Consumption.** Configure independently ordered tiles with custom labels and decimal places. Last 50 km, since charge and seven-day consumption are examples of external readings from template sensors, TripPulse or other integrations. A separate selection feeds range and charge-gain calculations. Values and units are styled separately, and additional entity tiles are available.

**Charging.** An active charge differs from a connected cable. Use charging, connector and status sources with optional scoped AC wallbox verification or power fallback. The card can show wall power with voltage/current, vehicle power, or battery power estimated from usable capacity, target SOC and time remaining. It can display estimated Range Added per hour, Ready at and eligible session energy. These stat labels can be customized.

**Location and warnings.** Use BLE home/away or a custom location entity with configurable binary polarity. Show door, window and boot warnings, unlocked and climate status, last reading and stale data. Add a custom message, generic entity tiles, and an optional on/off switch.

[Vehicle settings, status colours and examples](docs/vehicle-card.md)

## Vehicle Condition Card

<img src="docs/screenshots/condition-day.webp" width="385" alt="Daytime driveway with tyre readings">
<img src="docs/screenshots/condition-night.webp" width="385" alt="Night driveway with vehicle shadow">

Choose automatic, daytime or nighttime driveway, or studio. The top-down Chery Q has scene-dependent lighting, reflections, nighttime shadow and metallic-style recolouring. Presets and a custom Home Assistant colour picker are available, with a clear action to restore the previous preset.

<img src="docs/screenshots/condition-studio.webp" width="385" alt="Studio view with white paint">
<img src="docs/screenshots/condition-custom.webp" width="385" alt="Studio view with custom blue paint">

<img src="docs/screenshots/condition-warnings.webp" width="385" alt="Open door and window markers, low pressure, boot and voltage warnings">

- Monitor all four tyres in bar, kPa or psi and °C or °F. Set low/high pressure and high-temperature warning and critical thresholds.
- View position-specific door/window warning markers and aggregate condition, boot, lock, climate, 12 V, optional location and last reading. Voltage has configurable warning and critical thresholds.
- Choose always, warnings-only or hidden for individual display groups. Door and window warnings appear as markers on the top-down view.

[Condition settings and thresholds](docs/condition-card.md)

## Vehicle Trips Card

<img src="docs/screenshots/trips-completed.webp" width="385" alt="Last completed trip and five recent trips">
<img src="docs/screenshots/trips-current.webp" width="385" alt="Trip in progress with recent completed trips">

The current or last trip displays **Distance**, **Consumption**, **Duration** and **Average Speed**. The recent table adds date and time and lists distance, consumption and average speed for up to 30 completed trips. Refresh manually, choose metric or imperial units, rename labels and toggle either section.

<img src="docs/screenshots/trips-reduced.webp" width="385" alt="Trip estimate with reduced-confidence timing">

Trips reconstructs estimates while the dashboard is open using Recorder history for odometer, speed, SOC, ignition/HV Ready and active charging, plus configured usable battery capacity. Charging is excluded. The algorithm groups near-simultaneous samples, allows bounded late odometer corrections, handles delayed ignition and evaluates speed consistency. Rollback, missing data and short trips can suppress estimates. Recorder retention and sensor quality limit what can be recovered. The card does not log trips in the background.

A plain value means no reliability issue was detected, `~` means reduced confidence, and a dash means data is insufficient or unsupported.

[Trips settings and reconstruction details](docs/trips-card.md)

## Development branch

This branch packages the three cards for review. HACS normally installs from the default branch or a release. To test this branch before a release, use the manual installation steps with the bundle from `dev`.

## Installation

### HACS custom repository

Once the repository is accessible to your HACS instance and the bundle is present on its default branch or a release:

1. Open **HACS → ⋮ → Custom repositories**.
2. Add `https://github.com/NeillHerbst/ha-carlinko-cards` under **Dashboard**.
3. Find **CarLinko Cards**, select **Download**, then reload the dashboard.
4. In dashboard edit mode, add a card and choose **CarLinko Vehicle Card**, **CarLinko Vehicle Condition Card** or **Chery Q Trips Card**. Configure the card in its visual editor.

HACS installs one module for the collection. Check **Settings → Dashboards → Resources** if the cards do not appear. The resource should point to `/hacsfiles/ha-carlinko-cards/ha-carlinko-cards.js` as a JavaScript module. Advanced Mode in your profile may be required to view Resources.

### Manual installation

1. Download the [bundle from this branch](dist/ha-carlinko-cards.js) or use the identically named release asset.
2. Copy it to `/config/www/ha-carlinko-cards.js`.
3. Open **Settings → Dashboards → Resources**. Enable Advanced Mode in your profile if Resources is hidden.
4. Add `/local/ha-carlinko-cards.js?v=0.1.0` as a **JavaScript module**.
5. Reload the dashboard, then add and configure a card using the examples below.

### Migrate from standalone cards

1. Install the bundled resource through HACS or manually.
2. Remove the old resource entries for `chery-car-card.js`, `chery-condition-card.js` and `chery-trips-card.js`. Keep your existing card YAML.
3. Reload all open dashboard tabs.

### Upgrade

1. Download the new version in HACS. For manual installations, replace the JavaScript file and update the version in the resource URL.
2. Reload the dashboard. Keep a single resource entry for the bundle.

## Configuration

1. Edit your dashboard and select **Add card**.
2. Choose the card by name, or use **Manual** and start with the matching YAML.
3. Select your CarLinko device or map your entities. For Trips, enter the usable battery capacity and verify that all five sensor inputs have Recorder history.

```yaml
type: vertical-stack
cards:
  - type: custom:chery-car-card
  - type: custom:chery-condition-card
  - type: custom:chery-trips-card
    battery_kwh: 42.5 # Replace with your usable capacity.
```

- [Vehicle Card guide](docs/vehicle-card.md)
- [Vehicle Condition Card guide](docs/condition-card.md)
- [Vehicle Trips Card guide](docs/trips-card.md)
- [Manual entity dashboard example](examples/manual-entities.yaml)

## Troubleshooting

- **Custom element doesn't exist** — Check the module URL and browser console, then reload. Remove old standalone resources after migrating.
- **Missing readings** — Select a device if multiple vehicles exist. Check entity IDs, states and units in Developer Tools, then try manual overrides.
- **No recent trips** — Verify all required sensors have Recorder history, the configured capacity and minimum distance are correct, and your dashboard account can read history.
- **Unexpected charging or range** — Check charging and connector states, wallbox scope, and calculation units. Use the Vehicle Card's diagnostics to inspect inputs.

## Credits

Thanks to [sunsetseatime](https://github.com/sunsetseatime), the original Chery car card author for the design and ten embedded Chery Q images, and to subsequent contributors for maintaining the three baseline cards. See [attribution and redistribution status](docs/attribution.md). This is a community project independent of CarLinko and Chery.

See the [MIT licence](LICENSE) for newly authored project code and the attribution guide for bundled source notices and artwork permissions.
