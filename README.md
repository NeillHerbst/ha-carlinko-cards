# CarLinko Cards

CarLinko Cards is a collection of independent Home Assistant vehicle dashboard cards for EV status, condition and trips. The cards work with CarLinko and other vehicle integrations, with dedicated visuals for the Chery Q EV. Install one dashboard resource through Home Assistant Marketplace, then configure each card separately.

[![Project code license: MIT](https://img.shields.io/badge/project%20code-MIT-blue)](LICENSE)

[Vehicle](#carlinko-vehicle-card) · [Condition](#carlinko-vehicle-condition-card) · [Trips](#carlinko-trips-card) · [Install](#installation) · [Examples](#configuration) · [Supported vehicles](#supported-vehicles) · [Custom images](#using-your-own-vehicle-images) · [Vehicle requests](#requesting-additional-vehicle-support)

<img src="docs/screenshots/car-home.webp" width="250" alt="Vehicle parked at home"> <img src="docs/screenshots/condition-day.webp" width="250" alt="Condition driveway view"> <img src="docs/screenshots/trips-completed.webp" width="250" alt="Completed trip and recent history">

Screenshots show the current cards rendered in Chromium with fictional telemetry.

## Highlights and compatibility

- Optional CarLinko discovery and manual sensor mapping support CarLinko and other vehicle integrations. Each card has a native Home Assistant visual editor.
- The cards run in the dashboard, use local entity data and bundled artwork, and adapt to narrow layouts. The collection requires no backend component of its own.

## Supported Vehicles

The **Chery Q EV** is currently the only model with dedicated built-in visuals across the Vehicle Card and Vehicle Condition Card. That includes side-view parked, driving and charging scenes, day and night imagery, a top-down view, vehicle-specific paint recolouring and door/window marker positions, and scene-specific lighting, reflections and shadows.

| Feature | Chery Q EV | Other compatible EVs |
| --- | --- | --- |
| Vehicle status, charging, range and consumption | With compatible entities | With compatible entities |
| Dedicated built-in side-view and top-down artwork, paint masks and marker layout | Available | No model-specific visuals yet |
| Custom Vehicle Card images | Available | Available |
| Tyre and condition monitoring | With compatible sensors | With compatible sensors, shown on the Chery Q layout |
| Trip reconstruction | With compatible sensors and Recorder history | With compatible sensors and Recorder history |

Entity availability depends on your vehicle and integration. All three cards accept compatible Home Assistant entities through manual mapping. For another model, use [your own Vehicle Card images](#using-your-own-vehicle-images) or hide the imagery. The Vehicle Condition Card displays compatible readings on the built-in Chery Q top-down view. The CarLinko Trips Card is vehicle-agnostic and works with compatible EV sensors that have Recorder history.

## CarLinko Vehicle Card

<img src="docs/screenshots/car-home.webp" width="385" alt="Daytime at home with range, consumption and warning">
<img src="docs/screenshots/car-ac.webp" width="385" alt="Active AC charging with wall power and estimated ready time">

**Scenes.** The badge distinguishes parked, ready, driving, plugged in, charging, charge complete and unknown charging status. Driving and recognised charging scenes take priority. If no dedicated artwork applies, the card shows the parked scene for the current location and time of day. With missing or unavailable location data, it uses the home artwork and omits the location suffix. Home-only charging meters still require a confirmed home reading.

<img src="docs/screenshots/car-away-night.webp" width="385" alt="Parked away at night">
<img src="docs/screenshots/car-driving.webp" width="385" alt="Vehicle on the road">

<img src="docs/screenshots/car-idle.webp" width="385" alt="Connected to AC without active charging">
<img src="docs/screenshots/car-dc.webp" width="385" alt="DC charging showing vehicle power">

**Paint.** Choose the original cream/beige, purple/lavender, silver, white, grey, black, blue, green or a custom shade. The native colour picker and brightness control recolour the bundled bodywork while retaining scene lighting, reflections and trim. Clear Custom Colour restores the previous preset. Local replacement images keep their original colours.

<img src="docs/screenshots/car-purple.webp" width="245" alt="Lavender preset">
<img src="docs/screenshots/car-blue.webp" width="245" alt="Blue preset">

<img src="docs/screenshots/car-custom.webp" width="245" alt="Custom green paint">

**Battery and range.** See SOC, a battery bar, optional remaining kWh and optional OEM comparison. Choose km or mi. Range can come from a vehicle sensor, an external distance estimate, remaining kWh divided by consumption, or SOC scaled by a configured full-battery distance. Alternative methods can fall back to the OEM sensor.

**Consumption.** Configure independently ordered tiles with custom labels and decimal places. Last 50 km, since charge and seven-day consumption are examples of external readings from template sensors or compatible integrations. A separate selection feeds range and charge-gain calculations. Values and units are styled separately, and additional entity tiles are available.

**Charging.** An active charge differs from a connected cable. Use charging, connector and status sources with optional scoped AC wallbox verification or power fallback. The card can show wall power with voltage/current, vehicle power, or battery power estimated from usable capacity, target SOC and time remaining. It can display estimated Range Added per hour, Ready at and eligible session energy. These stat labels can be customised.

**Location and warnings.** Use BLE home/away or a custom location entity with configurable binary polarity. Show door, window and boot warnings, unlocked and climate status, last reading and stale data. Add a custom message, generic entity tiles, and an optional on/off switch.

[Vehicle settings, status colours and examples](docs/vehicle-card.md)

## CarLinko Vehicle Condition Card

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

## CarLinko Trips Card

<img src="docs/screenshots/trips-completed.webp" width="385" alt="Last completed trip and five recent trips">
<img src="docs/screenshots/trips-current.webp" width="385" alt="Trip in progress with recent completed trips">

The current or last trip displays **Distance**, **Consumption**, **Duration** and **Average Speed**. The recent table adds date and time and lists distance, consumption and average speed for up to 30 completed trips. Refresh manually, choose metric or imperial units, rename labels and toggle either section.

<img src="docs/screenshots/trips-reduced.webp" width="385" alt="Trip estimate with reduced-confidence timing">

Trips reconstructs estimates while the dashboard is open using Recorder history for odometer, speed, SOC, ignition/HV Ready and active charging, plus configured usable battery capacity. Charging is excluded. The algorithm groups near-simultaneous samples, allows bounded late odometer corrections, handles delayed ignition and evaluates speed consistency. Rollback, missing data and short trips can suppress estimates. Recorder retention and sensor quality limit what can be recovered. The card does not log trips in the background.

A plain value means no reliability issue was detected, `~` means reduced confidence, and a dash means data is insufficient or unsupported.

[Trips settings and reconstruction details](docs/trips-card.md)

## Installation

### Home Assistant Marketplace

Once the bundle is available on the default branch or in a release, install it as a custom repository. To try the current development bundle, use manual installation below.

1. In Home Assistant 2026.11 or later, open **Settings → Marketplace → Add from link**.
2. Connect GitHub if prompted, enter `https://github.com/NeillHerbst/ha-carlinko-cards`, then select **Add**. Choose **Dashboard** if asked for the content type.
3. Open **CarLinko Cards**, select **Install**, then reload the dashboard.
4. In dashboard edit mode, add **CarLinko Vehicle Card**, **CarLinko Vehicle Condition Card** or **CarLinko Trips Card** and configure it in the visual editor.

Marketplace installs one JavaScript module for the collection. If you manage dashboard resources in YAML, add the resource shown in the install dialog. Marketplace serves dashboard resources under `/local/community/`. Older HACS installs can keep working with their existing `/hacsfiles/` URLs. See the [official Marketplace guide](https://www.home-assistant.io/integrations/marketplace/).

### Legacy HACS

On earlier installations using HACS, open **HACS → ⋮ → Custom repositories**, enter `https://github.com/NeillHerbst/ha-carlinko-cards` and select **Dashboard**. Once the bundle is available on the default branch or in a release, download **CarLinko Cards** and reload your browser. For YAML-managed resources, use the module URL shown by HACS, normally `/hacsfiles/ha-carlinko-cards/ha-carlinko-cards.js`.

### Manual installation

1. Download the [bundle from this branch](dist/ha-carlinko-cards.js) or use the identically named release asset.
2. Copy it to `/config/www/ha-carlinko-cards.js`.
3. Open **Settings → Dashboards → Resources**. Enable Advanced Mode in your profile if Resources is hidden.
4. Add `/local/ha-carlinko-cards.js?v=0.1.1` as a **JavaScript module**.
5. Reload the dashboard, then add and configure a card using the examples below.

### Migrate from standalone cards

1. Install the bundled resource through Marketplace or manually.
2. Remove the old resource entries for `chery-car-card.js`, `chery-condition-card.js` and `chery-trips-card.js`. Keep your existing card YAML.
3. Reload all open dashboard tabs.

### Upgrade

1. Use **Settings → Updates** for Marketplace or update through legacy HACS. For manual installations, replace the JavaScript file and update the version in the resource URL.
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
- [CarLinko Trips Card guide](docs/trips-card.md)
- [Manual entity dashboard example](examples/manual-entities.yaml)

### Device selection and overrides

The visual editor selects a single compatible device automatically. Saving the card persists its ID in `device`. When more than one is available, choose **Vehicle Device (Optional)** to enable discovery, or select sensors manually. An unavailable saved device stays selected. Older `device_id` configurations remain valid.

**Auto** fields follow the selected device. **Manual** values stay in place when you switch vehicles, so review them before saving. Clear one override to resume discovery for that sensor, or use **Restore Automatic Discovery** to remove all listed sensor overrides on this card. This includes a manually selected calculation sensor for consumption. Separate consumption tiles, custom images and other settings are preserved.

### Titles and appearance

Use **Show Card Title** and **Card Title** in each editor, or set `show_title` and `name` in YAML. The Vehicle Card starts with **Vehicle Overview** hidden. **Vehicle Condition** and **Vehicle Trips** are visible by default. Each card keeps its own title when hidden.

Open **Vehicle Appearance** on either image card and select **Custom** under **Vehicle Colour**. The Home Assistant colour wheel appears directly below the selector. Adjust brightness or use **Clear Custom Colour** to return to your previous preset. The cards follow Home Assistant theme colours while retaining the original photographic lighting.

<img src="docs/screenshots/editor-sensors.webp" width="350" alt="Sensor Overrides with a manual battery selection and automatically discovered range">
<img src="docs/screenshots/editor-colour.webp" width="350" alt="Custom title and native colour wheel directly below Vehicle Colour">

## Using Your Own Vehicle Images

Add your own Vehicle Card imagery in the dashboard YAML editor. One default image can cover every state. You can also add different images for parked, driving or charging scenes in daylight and at night.

1. Create `/config/www/vehicle-images/` and copy your image there. Home Assistant serves it under `/local/vehicle-images/`.
2. Open the Vehicle Card in dashboard edit mode and switch to the YAML editor. Add the image settings below alongside your existing device and sensor settings. Use `image_pack: none` to disable the bundled Chery Q artwork.
3. Save the card and reload the dashboard.

```yaml
type: custom:chery-car-card
image_pack: none
images:
  default: /local/vehicle-images/my-car.webp
```

No JavaScript edits or rebuild are needed. The [custom image guide](docs/vehicle-card.md#using-your-own-vehicle-images) covers setup, supported keys and fallback order. Custom replacement imagery is available for the Vehicle Card. The Condition Card still uses its built-in Chery Q view.

## Requesting Additional Vehicle Support

Would you like dedicated visuals for your vehicle? The project is designed to expand to additional models. Visit the [GitHub Issues page](https://github.com/NeillHerbst/ha-carlinko-cards/issues) and open a request using the [Vehicle Support Request template](.github/ISSUE_TEMPLATE/vehicle-support.md). Where possible, include:

- Vehicle make and model, plus model year or generation where relevant.
- Side-view and top-down reference images, with permission to share them.
- Available Home Assistant integrations and the entities they expose.
- Vehicle-specific requirements, such as paint options or marker positions.

Dedicated support can include day/night home and away artwork, driving and AC/DC charging scenes, and paint masks for the Vehicle Card. For the Condition Card it can include correctly positioned top-down artwork, paint masks, door and window markers, lighting and aligned shadows across driveway and studio scenes. Requests help guide development and do not guarantee implementation.

Community contributions are welcome. Submit model-specific artwork or other vehicle support changes in a pull request targeting `dev`. Artwork included in the project must have documented redistribution rights.

## Contributing

Artwork, integration compatibility, bug fixes, features, documentation and tests are welcome. Open an issue to discuss significant changes and target `dev` with pull requests. [Contribution guidelines](CONTRIBUTING.md)

## Troubleshooting

- **Custom element doesn't exist** — Check the module URL and browser console, then reload. Remove old standalone resources after migrating.
- **Missing readings** — Select a device if multiple vehicles exist. Check entity IDs, states and units in Developer Tools, then try manual overrides.
- **No recent trips** — Verify all required sensors have Recorder history, the configured capacity and minimum distance are correct, and your dashboard account can read history.
- **Unexpected charging or range** — Check charging and connector states, wallbox scope, and calculation units. Use the Vehicle Card's diagnostics to inspect inputs.

## Credits

Thanks to [sunsetseatime](https://github.com/sunsetseatime), the original Chery car card author, for the design and ten embedded Chery Q images, and to subsequent contributors for maintaining the three cards. See [attribution and redistribution status](docs/attribution.md). This is a community project independent of CarLinko and Chery.

See the [MIT licence](LICENSE) for newly authored project code and the attribution guide for bundled source notices and artwork permissions.
