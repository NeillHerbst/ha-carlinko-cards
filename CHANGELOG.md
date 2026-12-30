# Changelog

## Unreleased

### Added

- Added OMODA E5 to the Vehicle and Vehicle Condition cards with four location scenes, an overhead view and approximate display colours.

### Added

- The Condition Card shows a status per wheel for cars with indirect tyre monitoring.

### Fixed

- The Condition Card discovers the ha-carlinko 12 V battery sensor.
- The Trips Card discovers the ha-carlinko battery sensor from its translation key, so renamed or translated entity IDs work.
- The Trips Card recognises the `charge_complete`, `charge_canceled`, `stop_charging` and `hot_charging` states, and keeps trips that start in the same update that ends a charge.
- Both vehicle packs now show parked artwork when no dedicated scene applies. Unknown location uses the home image without adding a location suffix or enabling a home-only meter.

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
