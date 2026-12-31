# Contributing

Community contributions are welcome, including new vehicle support and artwork, improvements to existing scenes, compatibility with other integrations, bug fixes, features, documentation and tests.

1. Discuss significant changes in a [GitHub issue](https://github.com/NeillHerbst/ha-carlinko-cards/issues).
2. Fork the repository.
3. Create a feature branch based on `dev`.
4. Make and test the changes. With Node.js 24, run `npm run build`, `npm run check` and `npm test`. If you edit a card in `src/`, include the regenerated `dist/` bundle.
5. Update the relevant guides and examples.
6. Target `dev` with pull requests, including new features and vehicle support. Do not open pull requests directly against `main`.

Keep existing card configurations compatible, including custom card and editor identifiers, and follow the existing visual design. Avoid unnecessary dependencies. Use synthetic or anonymised vehicle data in screenshots and fixtures. Omit credentials, private history and personal vehicle identifiers.

## Vehicle artwork

For dedicated support, consider both cards. The Vehicle Card needs suitable side-view scenes and paint masks. The Vehicle Condition Card needs compatible top-down artwork, paint masks, marker positions, and lighting and shadows for its driveway and studio scenes. Keep assets with the cards that use them. Document the provenance and redistribution rights for each asset, and preserve existing licences and author credits.

## Entity discovery

All cards discover entities through [vehicle-discovery.js](src/vehicle-discovery.js). Add new entity names to its roles table. Use `aliases` for names that are safe at the end of an entity ID, and `keys` for names that should match a translation key only. A combined door or window entity only feeds the overall status, never a single position.

## Editor and layout checks

Exercise both single-device and multiple-device configurations. Confirm that clearing a manual sensor restores discovery and that reopening the editor preserves the selected device and custom title. Check narrow and wide layouts in both themes. Follow the [browser capture instructions](docs/screenshots/README.md) to update affected screenshots using synthetic readings.

## Vehicle rendering checks

Keep diagnostics and clock updates independent of scene rendering. Use the [vehicle rendering guide](docs/vehicle-rendering.md) to run the DOM, focus and paint regressions and compare rendering performance.

## Releases

Maintainers update the package version and changelog, rebuild and validate, then push the validated commit and matching semantic version tag once redistribution is cleared. Tags such as `v0.2.0-rc1` publish a GitHub pre-release using the matching changelog section. Stable tags create a draft for review. Keep the `hacs.json` manifest, validation workflow and `ha-carlinko-cards.js` asset name for Home Assistant Marketplace and legacy HACS compatibility. Check the published asset against the tagged build and test installation as a custom Dashboard repository before considering catalogue submission. Use the [Marketplace installation and pre-release steps](README.md#home-assistant-marketplace) to verify the default stable install and opt-in pre-release updates.

See the [vehicle pack guide](docs/vehicle-packs.md) for adding model assets, paint masks and fallbacks.


## Recorder and trip graphs

Keep trip boundaries in `src/trip-engine.js`. All trip cards share entity resolution and the connection-scoped Recorder cache in `src/trip-history.js`. Use matching reconstruction settings when checking the table and graph cards. Keep any future delayed-charging or trip finalisation fix in the shared engine. Keep the graph cursor tied to recorded timestamps when exposing estimated boundary values. Test missing telemetry with synthetic fixtures and run `node scripts/check-trip-graphs.cjs` with Playwright and Chromium available. The [styling guide](docs/trip-graph-styling.md) documents the public theme variables and selectors.
