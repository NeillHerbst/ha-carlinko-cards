# CarLinko Cards

CarLinko Cards is a Marketplace-compatible collection of five independent dashboard cards. Install the collection as one resource through Home Assistant Marketplace (formerly HACS). Check EV range and charging, monitor tyres and doors, or reconstruct recent trips from Recorder history. Connect CarLinko or map compatible sensors from another vehicle integration.

**[v0.2.0-rc5](CHANGELOG.md#v020-rc5)** includes shared entity discovery across all five cards, a responsive Trip Consumption Comparison chart, a compact Trip Analysis selector, and consistent vehicle colours and warnings. The latest stable release is **[v0.1.1](https://github.com/NeillHerbst/ha-carlinko-cards/releases/tag/v0.1.1)**.

[![Open in Home Assistant Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=NeillHerbst&repository=ha-carlinko-cards&category=plugin)
[![Project code license: MIT](https://img.shields.io/badge/project%20code-MIT-blue)](LICENSE)

[Vehicle](#carlinko-vehicle-card) · [Condition](#carlinko-vehicle-condition-card) · [Trips](#carlinko-trips-card) · [Trip graphs](#trip-graphs)<!-- ha-marketplace:exclude-start --> · [Install](#installation)<!-- ha-marketplace:exclude-end --> · [Examples](#configuration) · [Supported vehicles](#supported-vehicles) · [Custom images](#using-your-own-vehicle-images) · [Vehicle requests](#requesting-additional-vehicle-support)

<p align="center">
  <img src="docs/screenshots/car-home.webp" width="32%" alt="Daytime at home with range, consumption and warning">
  <img src="docs/screenshots/condition-day.webp" width="32%" alt="Daytime driveway with tyre readings">
  <img src="docs/screenshots/trips-completed.webp" width="32%" alt="Last completed trip and five recent trips">
  <br><em>Vehicle · Vehicle Condition · Trips</em>
</p>

Card previews use Chromium and fictional telemetry. Select an image to see the full-size view.

## Highlights and compatibility

- Optional CarLinko discovery and manual sensor mapping support CarLinko and other vehicle integrations. Each card has a native Home Assistant visual editor.
- The cards run in the dashboard, use local entity data and bundled artwork, and adapt to narrow layouts. The collection requires no backend component of its own.

## Supported vehicles

| Built-in artwork | Chery Q EV | Jaecoo J5 EV and OMODA E5 |
| --- | --- | --- |
| Home and away scenes | Day and night | Day and night |
| Driving and charging | Dedicated scenes where supported | Driving uses the away scene. Charging follows location. |
| Top-down Condition Card | Driveway day/night and studio | Driveway day/night and studio, with model-specific marker positions |
| Paint | Chery presets and Custom | White, Silver, Black and Custom |

Choose **Vehicle Model** under **Vehicle Appearance** separately on each image card. In YAML, use `vehicle_model: jaecoo_j5_ev` or `vehicle_model: omoda_e5`. Existing cards default to the Chery Q EV. The model affects artwork and paint. The Home Assistant device and sensor mappings still control vehicle status, charging, range and condition.

For another vehicle, use [your own Vehicle Card images](#using-your-own-vehicle-images) or hide the imagery. The Trips Card uses compatible EV sensors with Recorder history regardless of model. See the [vehicle pack guide and galleries](docs/vehicle-packs.md) for the new scenes, model selector and contribution details.

<p align="center">
  <img src="docs/screenshots/j5-car-home.webp" width="32%" alt="Jaecoo J5 EV parked at home in daylight">
  <img src="docs/screenshots/j5-car-ac-night.webp" width="32%" alt="Jaecoo J5 EV actively charging while using the home night artwork">
  <img src="docs/screenshots/j5-condition-custom.webp" width="32%" alt="Jaecoo J5 EV top-down in the studio with custom blue paint">
  <br><em>Jaecoo J5 EV · Home by day, AC charging at night and custom blue in the studio</em>
</p>

### OMODA E5

Select **OMODA E5** under **Vehicle Appearance** in both cards.

<p align="center">
  <img src="docs/screenshots/e5-car-home.webp" width="32%" alt="OMODA E5 Parked at home by day">
  <img src="docs/screenshots/e5-car-home-night.webp" width="32%" alt="OMODA E5 Parked at home at night">
  <img src="docs/screenshots/e5-car-away-day.webp" width="32%" alt="OMODA E5 Parked away">
  <br><em>Home by day · Home at night · Parked away</em>
</p>

<p align="center">
  <img src="docs/screenshots/e5-car-ac-night.webp" width="32%" alt="OMODA E5 AC charging at home at night">
  <img src="docs/screenshots/e5-condition-day.webp" width="32%" alt="OMODA E5 Driver door, window and boot warnings on the daytime driveway">
  <img src="docs/screenshots/e5-condition-custom.webp" width="32%" alt="OMODA E5 Custom blue paint against the studio background">
  <br><em>AC charging · Driveway with warnings · Studio with custom paint</em>
</p>

## CarLinko Vehicle Card

**Scenes.** Sensor readings distinguish parked, ready, driving, plugged in, charging and charge complete. Driving and recognised charging scenes take priority. If no dedicated artwork applies, the card shows the parked scene for the current location and time of day. With missing or unavailable location data, it uses the home artwork and omits the location suffix. Home-only charging meters still require a confirmed home reading.

<p align="center">
  <img src="docs/screenshots/car-home.webp" width="32%" alt="Daytime at home with range, consumption and warning">
  <img src="docs/screenshots/car-away-night.webp" width="32%" alt="Parked away at night">
  <img src="docs/screenshots/car-driving.webp" width="32%" alt="Vehicle on the road">
  <br><em>Chery Q EV · Home, away at night and driving</em>
</p>

<p align="center">
  <img src="docs/screenshots/car-idle.webp" width="32%" alt="Connected to AC without active charging">
  <img src="docs/screenshots/car-ac.webp" width="32%" alt="Active AC charging with wall power and estimated ready time">
  <img src="docs/screenshots/car-dc.webp" width="32%" alt="DC charging showing vehicle power">
  <br><em>Connected but idle · AC charging · DC charging</em>
</p>

**Paint.** The Chery Q defaults to **Cream / Beige** in the Vehicle Card and **White** in the Condition Card. Both views offer the same nine choices, including Custom. The J5 and E5 default to **White** and offer Silver, Black and Custom. Default colours use the original artwork. Factory finishes have not been verified. All three models support **Custom** with the Home Assistant colour picker. Recolouring preserves reflections and trim. Replacement images keep their original colours.

<p align="center">
  <img src="docs/screenshots/car-purple.webp" width="32%" alt="Lavender preset">
  <img src="docs/screenshots/car-blue.webp" width="32%" alt="Blue preset">
  <img src="docs/screenshots/car-custom.webp" width="32%" alt="Custom green paint">
  <br><em>Chery Q EV · Lavender, blue and custom green</em>
</p>

**Battery and range.** See SOC, a battery bar, optional remaining kWh and optional OEM comparison. Choose km or mi. Range can come from a vehicle sensor, an external distance estimate, remaining kWh divided by consumption, or SOC scaled by a configured full-battery distance. Alternative methods can fall back to the OEM sensor.

**Consumption.** Configure independently ordered tiles with custom labels and decimal places. Last 50 km, since charge and seven-day consumption are examples of external readings from template sensors or compatible integrations. A separate selection feeds range and charge-gain calculations. Values and units are styled separately, and additional entity tiles are available.

**Charging.** An active charge differs from a connected cable. Use charging, connector and status sources with optional scoped AC wallbox verification or power fallback. The card can show wall power with voltage/current, vehicle power, or battery power estimated from usable capacity, target SOC and time remaining. It can display estimated Range Added per hour, Ready at and eligible session energy. These stat labels can be customised.

**Location and warnings.** Use BLE home/away or a custom location entity with configurable binary polarity. Show door, window, sunroof and boot warnings, unlocked and climate status, last reading and stale data. Add a custom message, generic entity tiles, and an optional on/off switch.

[Vehicle settings, status colours and examples](docs/vehicle-card.md)

## CarLinko Vehicle Condition Card

All three models offer a studio view and a driveway that follows daylight or stays in day or night mode. Each has its own paint mask and door and window marker positions. Use the same model and colour settings on both cards for a matching dashboard.

<p align="center">
  <img src="docs/screenshots/condition-day.webp" width="32%" alt="Daytime driveway with tyre readings">
  <img src="docs/screenshots/condition-night.webp" width="32%" alt="Night driveway with vehicle shadow">
  <img src="docs/screenshots/condition-studio.webp" width="32%" alt="Studio view with white paint">
  <br><em>Chery Q EV · Daytime driveway, nighttime driveway and studio</em>
</p>

<p align="center">
  <img src="docs/screenshots/condition-custom.webp" width="32%" alt="Studio view with custom blue paint">
  <img src="docs/screenshots/condition-warnings.webp" width="32%" alt="Open door, window and sunroof markers, low pressure, boot and voltage warnings">
  <img src="docs/screenshots/j5-condition-day.webp" width="32%" alt="Jaecoo J5 EV with position-specific door and window warnings">
  <br><em>Custom Chery Q paint · Chery Q warnings · J5 warnings</em>
</p>

- Monitor all four tyres in bar, kPa or psi and °C or °F. Set low/high pressure and high-temperature warning and critical thresholds.
- View position-specific door/window warning markers and aggregate condition, sunroof, boot, lock, climate, 12 V, optional location and last reading. Voltage has configurable warning and critical thresholds.
- Choose always, warnings-only or hidden for individual display groups. Door, window and sunroof warnings appear as markers on the top-down view.

[Condition settings and thresholds](docs/condition-card.md)

## CarLinko Trips Card

<p align="center">
  <img src="docs/screenshots/trips-completed.webp" width="32%" alt="Last completed trip and five recent trips">
  <img src="docs/screenshots/trips-current.webp" width="32%" alt="Trip in progress with recent completed trips">
  <img src="docs/screenshots/trips-reduced.webp" width="32%" alt="Trip estimate with reduced-confidence timing">
  <br><em>Completed trip · Trip in progress · Reduced confidence</em>
</p>

The current or last trip displays **Distance**, **Consumption**, **Duration** and **Average Speed**. The recent table adds date and time and lists distance, consumption and average speed for up to 30 completed trips. Refresh manually, choose metric or imperial units, rename labels and toggle either section.

The Trips Card reconstructs journeys while the dashboard is open using Recorder history for odometer, speed, SOC, ignition/HV Ready and active charging. Usable battery capacity is optional and enables consumption estimates. Charging is excluded. The shared engine groups near-simultaneous samples, allows bounded late odometer corrections, and can recover drives after a delayed charging-off update when fresh movement confirms them. Recovered timing has reduced confidence, and ambiguous SOC leaves consumption unavailable. Rollback, missing data and short trips can suppress estimates. Recorder retention and sensor quality limit what can be recovered. The card does not log trips in the background.

A plain value means no reliability issue was detected, `~` means reduced confidence, and a dash means data is insufficient or unsupported.

[Trips settings and reconstruction details](docs/trips-card.md)

## Trip graphs

**Trip Analysis** lets you select a completed trip and inspect supported speed and SOC steps together with a shared cursor. **Trip Consumption Comparison** charts recent completed trips with an estimated distance-weighted average, best trip and total distance. Select a bar to show trip details for up to 10 seconds. Both editors expose the Trips Card’s advanced reconstruction settings.

<table>
  <tr>
    <td valign="top" width="33%"><img src="docs/screenshots/trip-analysis.webp" width="100%" alt="Synthetic trip analysis with supported start and end readings"></td>
    <td valign="top" width="33%"><img src="docs/screenshots/trip-analysis-unavailable.webp" width="100%" alt="Synthetic trip analysis with explicit unavailable speed and SOC gaps"></td>
    <td valign="top" width="33%"><img src="docs/screenshots/trip-analysis-styled.webp" width="100%" alt="Trip Analysis with customised chart colours and metric labels"></td>
  </tr>
</table>

<table>
  <tr>
    <td valign="top" width="50%"><img src="docs/screenshots/trip-consumption.webp" width="100%" alt="Synthetic trip comparison in its default state"></td>
    <td valign="top" width="50%"><img src="docs/screenshots/trip-consumption-selected.webp" width="100%" alt="Synthetic trip comparison with a temporarily selected bar and its details"></td>
  </tr>
</table>

<table>
  <tr>
    <td valign="top" width="50%"><img src="docs/screenshots/trip-analysis-editor.webp" width="100%" alt="Trip Analysis Appearance editor with related switches and default labels"></td>
    <td valign="top" width="50%"><img src="docs/screenshots/trip-consumption-editor.webp" width="100%" alt="Trip Consumption Appearance editor including the Total Distance label"></td>
  </tr>
</table>

[Trip Analysis guide](docs/trip-analysis-card.md) · [Consumption Comparison guide](docs/trip-consumption-card.md) · [Example dashboard](examples/trip-graphs.yaml) · [Styling and Card-mod](docs/trip-graph-styling.md)

These screenshots use synthetic Recorder history.

<!-- ha-marketplace:exclude-start -->

## Installation

### Home Assistant Marketplace

Marketplace is the recommended installation method for Home Assistant **2026.11 and later**. Add CarLinko Cards as a custom repository. Marketplace offers stable releases by default.

1. Go to **Settings → Marketplace** and select **Add from link**.
2. Connect GitHub if prompted. Under **GitHub link**, enter `https://github.com/NeillHerbst/ha-carlinko-cards` and select **Add**. If Marketplace asks for the content type, select **Dashboard** and then **Add** again.
3. Open **CarLinko Cards**, select **Install**, review the version shown in the dialog, and select **Install** to confirm.
4. Reload your browser. In dashboard edit mode, add a CarLinko card. The available cards depend on the installed version.

Marketplace adds a single dashboard resource under `/local/community/`. If you manage resources in YAML, add the module URL shown in the install dialog. Home Assistant migrates existing HACS installs when you upgrade, and existing `/hacsfiles/` URLs continue to work. [Official Marketplace guide](https://www.home-assistant.io/integrations/marketplace/)

#### Install a pre-release

1. Install CarLinko Cards using the steps above, then open **Settings → Devices & services → Marketplace** and select the **CarLinko Cards** repository device.
2. Enable its **Pre-release** entity, which is disabled by default, then turn on the **Pre-release** switch.
3. Back up Home Assistant before updating. Open **Settings → Updates**, review the available version, and install the pre-release. For a specific available version, open the repository page in Marketplace and choose **⋮ → Install another version**.
4. Reload your browser. Turn off the **Pre-release** switch to follow the stable channel for future updates. To roll back an installed pre-release, restore your pre-update backup.

[Official Marketplace update and pre-release instructions](https://www.home-assistant.io/integrations/marketplace/#keeping-installations-up-to-date)

### Legacy HACS

Use these steps if you're running Home Assistant **prior to 2026.11** with HACS installed.

1. For a first install, open **HACS → ⋮ → Custom repositories**. Add `https://github.com/NeillHerbst/ha-carlinko-cards` as **Dashboard**.
2. Open **CarLinko Cards** and select **Download**, or **⋮ → Redownload** for an existing installation.
3. Confirm the stable version shown. To select a pre-release or a specific stable version, expand **Need a different version?** and choose the version from the list. To roll back, use **Redownload** and select **v0.1.1**. In older HACS versions you may need to enable **Show beta versions**.
4. Confirm the download and reload the browser. If you manage resources in YAML, use the module URL shown by HACS, normally `/hacsfiles/ha-carlinko-cards/ha-carlinko-cards.js`.

### Manual installation

1. Download `ha-carlinko-cards.js` from [GitHub Releases](https://github.com/NeillHerbst/ha-carlinko-cards/releases) or use the [bundle from this branch](dist/ha-carlinko-cards.js).
2. Copy it to `/config/www/ha-carlinko-cards.js`.
3. Open **Settings → Dashboards → Resources**. Enable Advanced Mode in your profile if Resources is hidden.
4. Add `/local/ha-carlinko-cards.js?v=0.2.0-rc5` as a **JavaScript module**. Match the version to your download.
5. Reload the dashboard, then add and configure a card using the examples below.

For manual rollback, replace the module with the stable release asset, update the resource URL to `?v=0.1.1`, and reload. Remove the Trip Analysis and Trip Consumption Comparison cards from the dashboard if you return to v0.1.1.

### Migrate from standalone cards

1. Install the bundled resource through Home Assistant Marketplace or manually.
2. Remove the old resource entries for `chery-car-card.js`, `chery-condition-card.js` and `chery-trips-card.js`. Keep your existing card YAML.
3. Reload all open dashboard tabs.

### Upgrade

1. In Home Assistant Marketplace, install updates from **Settings → Updates**. On older installations, update through legacy HACS. For manual installations, replace the JavaScript file and update the version in the resource URL.
2. Reload the dashboard. Keep a single resource entry for the bundle.

<!-- ha-marketplace:exclude-end -->

## Configuration

1. Edit your dashboard and select **Add card**.
2. Choose the card by name, or use **Manual** and start with the matching YAML.
3. Select your CarLinko device or map your entities. For Trips, enter the usable battery capacity if you want consumption estimates, and verify that all five sensor inputs have Recorder history.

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
- [Trip Analysis guide](docs/trip-analysis-card.md)
- [Trip Consumption Comparison guide](docs/trip-consumption-card.md)
- [Manual entity dashboard example](examples/manual-entities.yaml)

### Device selection and overrides

The visual editor selects a single compatible device automatically. Saving the card persists its ID in `device`. When more than one is available, choose **Vehicle Device (Optional)** to enable discovery, or select sensors manually. An unavailable saved device stays selected. Older `device_id` configurations remain valid. Discovery prefers CarLinko devices with a traction battery or odometer. If none have either, it considers devices with other recognised CarLinko sensors. Within the selected device, translation keys take priority and entity IDs provide a fallback when the key is unrecognised or missing. If a sensor shows **Multiple matches found, select manually**, choose the right entity yourself.

**Auto** fields follow the selected device. **Manual** values stay in place when you switch vehicles, so review them before saving. Clear one override to resume discovery for that sensor, or use **Restore Automatic Discovery** to remove all listed sensor overrides on this card. This includes a manually selected calculation sensor for consumption. Separate consumption tiles, custom images and other settings are preserved.

The Vehicle Card and the three trip cards support additional ignition and charging values under **Advanced State Interpretation**. Both vehicle cards share location and climate discovery. [Supported states and custom YAML](docs/vehicle-states.md)

### Titles and appearance

Use **Show Card Title** and **Card Title** in each editor, or set `show_title` and `name` in YAML. The Vehicle Card starts with **Vehicle Overview** hidden. **Vehicle Condition** and **Vehicle Trips** are visible by default. Each card keeps its own title when hidden.

Open **Vehicle Appearance** on either image card and select **Custom** under **Vehicle Colour**. The Home Assistant colour wheel appears directly below the selector. Adjust brightness or use **Clear Custom Colour** to return to your previous preset. The cards follow Home Assistant theme colours while retaining the original photographic lighting.

<table>
  <tr>
    <td width="33%" align="center" valign="top">
      <a href="docs/screenshots/editor-discovery.webp"><img src="docs/screenshots/editor-discovery.webp" width="100%" alt="Discovered Jaecoo J5 EV device and collapsed configuration groups"></a><br>
      Device discovery
    </td>
    <td width="33%" align="center" valign="top">
      <a href="docs/screenshots/editor-sensors.webp"><img src="docs/screenshots/editor-sensors.webp" width="100%" alt="Manual battery selection with automatically discovered range and usable energy"></a><br>
      Sensor overrides
    </td>
    <td width="33%" align="center" valign="top">
      <a href="docs/screenshots/editor-colour.webp"><img src="docs/screenshots/editor-colour.webp" width="100%" alt="Jaecoo J5 EV model selector, native colour wheel and brightness control"></a><br>
      Model and colour
    </td>
  </tr>
</table>

## Using your own vehicle images

Add your own Vehicle Card imagery in the dashboard YAML editor. One default image can cover every state. You can also add different images for parked, driving or charging scenes in daylight and at night.

1. Create `/config/www/vehicle-images/` and copy your image there. Home Assistant serves it under `/local/vehicle-images/`.
2. Open the Vehicle Card in dashboard edit mode and switch to the YAML editor. Add the image settings below alongside your existing device and sensor settings. Use `image_pack: none` to disable the selected model’s bundled artwork.
3. Save the card and reload the dashboard.

```yaml
type: custom:chery-car-card
image_pack: none
images:
  default: /local/vehicle-images/my-car.webp
```

No JavaScript edits or rebuild are needed. The [custom image guide](docs/vehicle-card.md#using-your-own-vehicle-images) covers setup, supported keys and fallback order. Custom replacement imagery is available for the Vehicle Card. The Condition Card uses the built-in view for its selected model.

## Requesting additional vehicle support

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
- **No recent trips** — Verify all required sensors have Recorder history, the minimum distance is appropriate, and your dashboard account can read history.
- **Unexpected charging or range** — Check charging and connector states, wallbox scope, and calculation units. Use the Vehicle Card's diagnostics to inspect inputs.

## Acknowledgements

Thanks to [sunsetseatime](https://github.com/sunsetseatime) for the original Chery Vehicle Card design and permission to redistribute its ten Chery Q images. Neill Herbst developed the additional cards for this project using AI-assisted development. Thanks to the community contributors who help develop and maintain the collection.

CarLinko Cards is an independent community project. It is not affiliated with, sponsored by or endorsed by CarLinko or the represented vehicle manufacturers, including Chery, Jaecoo and OMODA.

## Licensing

The [MIT licence](LICENSE) covers newly authored project code, including project-specific enhancements to the original Vehicle Card. The [attribution guide](docs/attribution.md) records the original source notice, artwork provenance and redistribution permission.
