# Changelog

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
