# Changelog

## Unreleased

- All five cards share vehicle state definitions where applicable. Detailed charging sensors take priority in trip discovery, and both vehicle cards share location and climate discovery.
- The Vehicle Card and the three trip cards offer optional additional ignition and charging states while preserving the legacy replacement lists. The trip cards share raw Recorder history and cache each effective interpretation separately.

## v0.2.0-rc5

RC5 supersedes RC4. The RC4 tag pointed to a commit with package version `0.2.0-rc3`, so release validation stopped before the JavaScript bundle could be attached. **v0.1.1** remains the latest stable release.

### Changed

- All five cards share CarLinko entity discovery. Saved device selection keeps discovery within that vehicle. Devices with a traction battery or odometer take priority when choosing a vehicle automatically.
- Manual sensor overrides take priority. Exact translation keys govern automatic matching, with entity ID fallback when an entity lacks a recognised key. When candidates match equally well, the editor asks for a manual selection.
- Trip Analysis lists completed trips newest first and offers a compact scrollable menu. The card follows the latest trip until you choose an older one.
- Vehicle colour selectors name the default artwork by colour. The Jaecoo J5 EV and OMODA E5 offer a single White choice, which accepts both legacy `original` and `white` values.

### Fixed

- The Trip Consumption Comparison chart fits five trips and their labels on narrow dashboards. Denser charts show fewer labels while keeping every trip selectable. The vertical axis stays visible on right-to-left dashboards.
- A 12 V battery level is excluded from automatic traction battery mapping.
- Both vehicle cards keep door, window and boot warnings active while they are closing or ajar. Both prefer the cover when a window or boot has a cover and a contact sensor. Lock and climate indicators use shared state interpretation, including HVAC action when available.

### Compatibility

- All three trip cards retain configurable ignition and charging states. Existing YAML, device settings and overrides continue to work with the single Marketplace bundle.
- Thanks to [jebentancour](https://github.com/jebentancour) for shared discovery and vehicle state interpretation, including real-world validation on the OMODA E5.

## v0.2.0-rc3

This pre-release brings all five dashboard cards together in one module. **v0.1.1** remains the stable release.

### Added

- OMODA E5 artwork joins Chery Q EV and Jaecoo J5 EV, with home and away scenes, an overhead view and configurable paint colours.
- CarLinko Trip Analysis and Trip Consumption Comparison add speed and battery SOC graphs, trip selection and distance-weighted consumption estimates.
- Sunroof discovery and manual mapping are available on both vehicle cards. The Vehicle Card shows an open warning. The Condition Card adds a status indicator, a roof marker and display controls.

### Improved

- Both vehicle cards update reading age and other time-sensitive values in place, preserve keyboard focus and reuse painted artwork. Temporary paint failures retry with a bounded delay.
- The trip cards share Recorder history requests and reconstruction settings. Trips can still show distance and timing when usable battery capacity is unavailable.
- Trip Analysis synchronises the speed and SOC cursor across recorded steps, marks both intersections and respects telemetry gaps. Trip Consumption shows details for 10 seconds after selection.
- Graph labels and native editor spacing are easier to scan. Metric-specific styling hooks support Card-mod.

### Fixed

- Trips can be recovered when fresh movement confirms a drive after delayed charging status. Late or incomplete readings can reduce estimate confidence.
- Both image cards keep their keyboard focus outlines visible. Their backgrounds fade consistently in light and dark themes.
- Unknown location uses parked home artwork without showing a home location or enabling a home-only wallbox meter.

### Compatibility

- Improved CarLinko battery and charging-state discovery and added indirect tyre status where no pressure sensor is available. Thanks to [jebentancour](https://github.com/jebentancour) for compatibility, image fading, keyboard focus and sunroof contributions.
- Existing card identifiers, YAML settings and the single `ha-carlinko-cards.js` resource continue to work. See the [attribution guide](docs/attribution.md) for source and artwork credits.

### Testing and known limitations

- Automated checks cover all five registrations. Chromium checks use synthetic telemetry for artwork, responsive layouts, sunroof states, keyboard focus and graph interactions.
- Trip calculations depend on Recorder retention and sensor quality. Display colours are visual approximations.
- See the [pre-release install and rollback steps](README.md#install-a-pre-release) for Home Assistant Marketplace and the [legacy HACS steps](README.md#legacy-hacs) for older installations.

## v0.2.0-rc2

RC2 updates the documentation for the Chery Q EV and Jaecoo J5 EV. The dashboard bundle is identical to RC1. Existing RC1 users can keep their current installation and YAML.

### Changed

- Aligned the README screenshot galleries and made card titles consistent across comparisons.
- Added dark-theme Home Assistant editor previews for device discovery, automatic and manual sensor selection, and vehicle model and paint selection.

### Testing this candidate

Follow the [Marketplace pre-release instructions](README.md#install-a-pre-release) to try **v0.2.0-rc2**. For Home Assistant versions prior to 2026.11, see [legacy HACS](README.md#legacy-hacs). The release also provides the `ha-carlinko-cards.js` module for manual installation.

## v0.2.0-rc1

This release candidate adds Jaecoo J5 EV visuals to the Vehicle and Vehicle Condition cards. **v0.1.0 remains the stable release.**

### Added

- Select **Vehicle Appearance → Vehicle Model → Jaecoo J5 EV** independently on each card, or set `vehicle_model: jaecoo_j5_ev`.
- Use home and away artwork by day and night, plus a top-down view with J5 door and window markers for the driveway and studio.
- Choose Original Artwork, White, Silver, Black or Custom on either J5 card. The colours are visual approximations.

### Changed

- Both image cards use a shared vehicle artwork registry. Chery Q EV remains the default. Existing card identifiers, YAML, custom images and Trips behaviour are unchanged.
- The README groups related screenshots for easier comparison.

### Fixed

- Extended J5 paint coverage around the bonnet, roof glass, pillars, wheel arches and rear panels.

### Testing this candidate

Follow the [Marketplace pre-release instructions](README.md#install-a-pre-release) to try **v0.2.0-rc1**. For Home Assistant versions prior to 2026.11, see [legacy HACS](README.md#legacy-hacs). The release also provides the `ha-carlinko-cards.js` module for manual installation.

J5 charging reuses the location scene and driving uses the away scene. A stationary J5 with unknown location has a plain header unless a custom image matches. Status still follows sensor data.

## v0.1.1

### Fixed

- Restored Vehicle Card artwork when location is missing, unknown or unavailable. The card uses the daytime or nighttime home scene as a visual fallback and omits the location suffix from the badge.
- Preserved driving, home AC and DC scenes. When dedicated artwork is unavailable, the card falls back to parked artwork. Custom images and visibility settings still apply.
- Home-only wallbox readings still require a confirmed home location. Existing dashboard YAML and resource identifiers remain valid.

## v0.1.0

### Added

- CarLinko Vehicle Card for battery, range, charging, consumption and warnings.
- CarLinko Vehicle Condition Card for top-down tyre and vehicle monitoring.
- CarLinko Trips Card for current and recent trips estimated from Recorder history.
- One dashboard module, native visual editors, optional titles, device discovery and manual sensor overrides.

### Changed

- Aligned card styling and light and dark theme support. The colour wheel now opens directly below Vehicle Colour.
- Preserved the original card and editor identifiers for existing dashboards.

### Fixed

- Saved device selection persists across editor sessions. Automatic sensor assignments are visible and stay separate from manual overrides.
- Repeated bundle loads keep one picker entry per card.

### Removed

- None in this initial collection release.
