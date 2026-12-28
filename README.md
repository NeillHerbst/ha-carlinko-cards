# CarLinko Cards

Custom Home Assistant vehicle dashboard cards compatible with CarLinko and other vehicle integrations, featuring vehicle status, charging, range, consumption, tyre monitoring and historical trip reconstruction. Install one JavaScript resource to add all three to the card picker. The cards use local Home Assistant entities and Recorder, with no backend component or CDN dependencies.

The visual editors support optional CarLinko device discovery, with aliases focused on [jebentancour/ha-carlinko](https://github.com/jebentancour/ha-carlinko). Discovery varies with integration implementation. Use manual entity selection for uncovered sensors or other integrations. TripPulse is optional as an entity provider for Vehicle and is unnecessary for Trips.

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

The screenshots below show the cards rendered in Chromium with synthetic Home Assistant data.

## Vehicle Card

See battery state, range, location, charging power and consumption on one card. The built-in day and night artwork depicts the Chery Q EV. For another vehicle, hide the artwork or supply local images.

<img src="docs/screenshots/vehicle.png" width="408" alt="Vehicle Card showing 72% battery and 196 km of range">

1. Add **CarLinko Vehicle Card** from the card picker.
2. Select your vehicle in the editor or enter entity overrides under **Sensor overrides**.
3. Choose a range method and add any external consumption sensors you want to display.

**Example** — Show an external range estimate.

```yaml
type: custom:chery-car-card
range_method: external
range_entity: sensor.example_range
entities:
  battery: sensor.example_soc
```

[Vehicle Card configuration](docs/vehicle-card.md)

## Vehicle Condition Card

See tyre pressure and temperature, door and window state, and boot warnings around a top-down Chery Q EV. Choose a driveway or studio background and customize the paint colour.

<img src="docs/screenshots/condition.png" width="408" alt="Vehicle Condition Card showing tyre pressures and temperatures">

1. Add **CarLinko Vehicle Condition Card**.
2. Choose your device or map the tyre and condition entities in the editor.
3. Choose a background and your preferred pressure and temperature units.

**Example** — Show a front-left pressure reading in the studio scene.

```yaml
type: custom:chery-condition-card
background: studio
entities:
  pressure_front_left: sensor.example_front_left_pressure
```

[Vehicle Condition Card configuration](docs/condition-card.md)

## Trips Card

See current or last trip estimates and recent completed trips for any EV with compatible sensors. The card uses Home Assistant Recorder history. Delayed telemetry, sensor resolution and Recorder retention can affect the results.

<img src="docs/screenshots/trips.png" width="408" alt="Trips Card showing a completed trip and recent trips">

1. Add **Chery Q Trips Card** from the card picker.
2. Select or discover odometer, speed, battery SOC, ignition or HV-ready, and active charging entities. Verify that Recorder includes all five.
3. Enter the vehicle's usable battery capacity and choose how many recent trips to show.

**Example** — Show up to five recent trips using manually selected entities.

```yaml
type: custom:chery-trips-card
battery_kwh: 42.5 # Replace with your vehicle's usable capacity.
recent_trip_count: 5
entities:
  odometer: sensor.example_odometer
  speed: sensor.example_speed
  soc: sensor.example_soc
  ignition: binary_sensor.example_ignition
  charging: binary_sensor.example_active_charging
```

[Trips Card configuration](docs/trips-card.md) · [Combined dashboard example](examples/manual-entities.yaml)

## Troubleshooting

- **Custom element doesn't exist** — Check the module URL and browser console, then reload. Remove old standalone resources after migrating.
- **Missing readings** — Select a device if multiple vehicles exist. Check entity IDs, states and units in Developer Tools, then try manual overrides.
- **No recent trips** — Verify all required sensors have Recorder history, the configured capacity and minimum distance are correct, and your dashboard account can read history.
- **Unexpected charging or range** — Check charging and connector states, wallbox scope, and calculation units. Use the Vehicle Card's diagnostics to inspect inputs.

## Credits

Thanks to [sunsetseatime](https://github.com/sunsetseatime), the original Chery car card author for the design and ten embedded Chery Q images, and to subsequent contributors for maintaining the three baseline cards. See [attribution and redistribution status](docs/attribution.md). This is a community project independent of CarLinko and Chery.
