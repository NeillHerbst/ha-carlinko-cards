# Screenshot provenance

The dashboard gallery shows the actual cards from the development bundle at 408 CSS pixels and 2× device scale. The capture script uses fixed timestamps, fictional state changes and a mocked Recorder response. It supplies a minimal dark card host and renders Material Design Icons from the corresponding MDI SVG files. No private telemetry or Home Assistant editor mockups are included.

The two editor details were captured separately with the actual Home Assistant frontend 20261223.0 form components and colour picker in Chromium, with synthetic registry and state data. Crops show the relevant controls. By default the capture script regenerates 17 dashboard views. It also checks long labels and titles at five widths with light and dark theme variables.

## Regenerate

1. Build the bundle with `npm run build`.
2. Make Chromium, Playwright and ImageMagick's `convert` available in your local tooling. Playwright is only needed for browser checks and captures.
3. Place the named SVGs from [Material Design Icons](https://github.com/Templarian/MaterialDesign/tree/master/svg) in a local directory. The icon names are listed in the capture script.
4. Run `MDI_DIR=/path/to/svg node scripts/capture-docs.cjs` from the repository root. Set `CHROMIUM` if the executable is outside `/usr/bin/chromium`.

Use `MDI_DIR=/path/to/svg node scripts/capture-docs.cjs --jaecoo` to capture the J5 dashboard gallery and run its layout checks without replacing the Chery Q screenshots. The J5 model selector capture uses genuine Home Assistant frontend 20261223.0 components with synthetic registry data.

Run `node scripts/check-j5-paint.cjs` to check panel coverage, protected details and transparency in Chromium without writing screenshots.
