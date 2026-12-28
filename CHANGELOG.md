# Changelog

## v0.1.0

### Added

- Single HACS Dashboard module, individual card guides, synthetic tests and draft release automation.
- Baseline cards: Vehicle v2.9, Vehicle Condition v1.0.4 and Vehicle Trips v0.1.5.

### Changed

- Package all three baseline cards into one resource while retaining independent card and editor identifiers.

### Fixed

- Guard the Vehicle Card picker entry against duplicate registration when a resource is evaluated again.

### Removed

- No removals from the supplied baseline. Trips already uses Recorder exclusively.
