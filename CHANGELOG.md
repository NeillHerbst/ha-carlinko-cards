# Changelog

## Unreleased

### Added

- Added OMODA E5 to the Vehicle and Vehicle Condition cards with four location scenes, an overhead view and approximate display colours.
- Added CarLinko Trip Analysis and Trip Consumption Comparison cards with native SVG graphs and Home Assistant visual editors.
- Sunroof support. The Vehicle Card warns when it is open. The Condition Card shows its status and marks an open sunroof on the roof. Set `entities.sunroof` or let the cards discover it.
- The Condition Card shows a status per wheel for cars with indirect tyre monitoring.

### Changed

- Vehicle and Vehicle Condition update reading age and stale warnings in place. Sensor updates preserve unaffected artwork and keyboard focus, and the cards reuse painted artwork.
- Trip cards now share Recorder requests and the existing reconstruction algorithm. Usable battery capacity is optional and only affects consumption estimates.

### Fixed

- The shared trip cursor follows supported plotted steps and marks both available intersections.
- Trip Consumption shows details only after deliberate selection and clears them after 10 seconds. Its chart labels and weighted-average legend are easier to scan.
- Native card editors use consistent spacing. Graph label fields show their defaults without saving them as overrides.

- Trip graphs include accepted near-simultaneous end readings and preserve their recorded offsets in the cursor.
- The shared trip engine can recover drives when charging status clears late and fresh movement confirms the trip within six minutes. Recovered timing has reduced confidence and ambiguous SOC leaves consumption unavailable.

- Trip Analysis holds the Recorder SOC state across sparse updates, preserves unavailable intervals and includes supported start and end readings. Accepted late SOC appears in the summary with a timing note.
- Both trip graph editors expose advanced reconstruction settings. Consumption estimates are labelled and summary tiles have stable metric-specific styling hooks.

- The Condition Card discovers the ha-carlinko 12 V battery sensor.
- The Trips Card discovers the ha-carlinko battery sensor from its translation key, so renamed or translated entity IDs work.
- The Trips Card recognises the `charge_complete`, `charge_canceled`, `stop_charging` and `hot_charging` states, and keeps trips that start in the same update that ends a charge.
- Both vehicle packs now show parked artwork when no dedicated scene applies. Unknown location uses the home image without adding a location suffix or enabling a home-only meter.
- The Vehicle Card image fades into the card in light themes too, with the same fade height as the Condition Card, which stays below the wheels. Neither card shows a thin line under the image.
- Keyboard focus outlines are complete and look the same in the Vehicle and Condition cards. Before, the image or the card edge cut some of them off.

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
