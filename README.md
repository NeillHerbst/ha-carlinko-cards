# CarLinko Cards

Custom Home Assistant vehicle dashboard cards compatible with CarLinko and other vehicle integrations, featuring vehicle status, charging, range, consumption, tyre monitoring and historical trip reconstruction. Install one JavaScript resource to add all three to the card picker. The cards use local Home Assistant entities and Recorder, with no backend component or CDN dependencies.

| Card | Features | Vehicle support |
| --- | --- | --- |
| [Vehicle](docs/vehicle-card.md) | Status, location, charging, battery, range, consumption and warnings | Chery Q EV artwork. Other vehicles can use compatible sensors with the artwork hidden or replaced by local images. |
| [Vehicle Condition](docs/condition-card.md) | Top-down view, tyre pressure and temperature, doors, windows, boot and warnings | Chery Q EV artwork and layout. |
| [Trips](docs/trips-card.md) | Current or last trip and recent trips estimated from Recorder history | Any EV with compatible recorded sensors. |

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

### Manual installation and migration

Copy `dist/ha-carlinko-cards.js` from a checkout, or the identically named release asset, to `/config/www/ha-carlinko-cards.js`. Add `/local/ha-carlinko-cards.js?v=0.1.0` as a JavaScript module under Dashboard Resources. If you previously loaded standalone resources, remove the resource entries for `chery-car-card.js`, `chery-condition-card.js` and `chery-trips-card.js` when switching to the bundle. Keep your card YAML. Reload all dashboard tabs so none retain earlier element definitions.

To upgrade, download the new HACS version or replace the manually installed file and update its query string. Reload the dashboard. Avoid loading both HACS and manual copies.

## Dashboard YAML

```yaml
type: vertical-stack
cards:
  - type: custom:chery-car-card
  - type: custom:chery-condition-card
  - type: custom:chery-trips-card
    battery_kwh: 42.5 # Example only. Enter your EV's usable capacity.
```

Use the card guides or [manual entity examples](examples/manual-entities.yaml) to select sensors. Trips needs history for odometer, speed, SOC, ignition and active charging. Delayed telemetry, sensor resolution and Recorder retention affect its estimates.

## Troubleshooting

- **Custom element doesn't exist** — Check the module URL and browser console, then reload. Remove old standalone resources after migrating.
- **Missing readings** — Select a device if multiple vehicles exist. Check entity IDs, states and units in Developer Tools, then try manual overrides.
- **No recent trips** — Verify all required sensors have Recorder history, the configured capacity and minimum distance are correct, and your dashboard account can read history.
- **Unexpected charging or range** — Check charging and connector states, wallbox scope, and calculation units. Use the Vehicle Card's diagnostics to inspect inputs.

## Credits

Thanks to the original Chery car card author for the design and ten embedded Chery Q images, and to subsequent contributors for maintaining the three baseline cards. See [attribution and redistribution status](docs/attribution.md). This is a community project independent of CarLinko and Chery.
