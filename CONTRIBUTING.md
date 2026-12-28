# Contributing

Use Node.js 24 and run `npm run build`, `npm run check` and `npm test`. There are no npm dependencies. Edit individual cards in `src/` and include the regenerated `dist/` bundle. Preserve existing card types, editor names and YAML keys.

Keep model-specific imagery within the cards that use it. Document provenance and redistribution permissions before adding assets. Use synthetic data and omit private history, personal entity IDs and credentials.

For a release, update the package version and changelog, rebuild and validate. Once redistribution is cleared, push the validated commit and matching semantic version tag. Check the draft release asset and complete the HACS custom repository smoke test before considering catalogue submission.
