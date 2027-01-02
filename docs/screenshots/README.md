# Screenshot provenance

The dashboard gallery shows the actual cards from the bundled JavaScript at 408 CSS pixels and 2× device scale. The capture script uses fixed timestamps, fictional state changes and a mocked Recorder response. It supplies a minimal dark card host and renders Material Design Icons from the corresponding MDI SVG files. No private telemetry or Home Assistant editor mockups are included.

The gallery keeps card titles visible and uses the same canvas height within each comparison. Shorter cards have neutral dashboard space below them. The capture script checks that the complete card fits before taking the screenshot.

The three editor previews use the Vehicle Card editor with genuine Home Assistant frontend 20261223.0 components, default dark theme, Roboto fonts and synthetic device and entity data. Each frame is 408 × 620 CSS pixels at 2× scale. The frames start at the device selector, Sensor Overrides and Vehicle Appearance respectively. The last two show only the relevant part of the expanded group.

## Regenerate dashboard views

1. Build the bundle with `npm run build`.
2. Make Chromium, Playwright and ImageMagick's `convert` available in your local tooling. Playwright is only needed for browser checks and captures.
3. Place the named SVGs from [Material Design Icons](https://github.com/Templarian/MaterialDesign/tree/master/svg) in a local directory. The icon names are listed in the capture script.
4. Run `MDI_DIR=/path/to/svg node scripts/capture-docs.cjs` from the repository root. Set `CHROMIUM` if the executable is outside `/usr/bin/chromium`.

Use `MDI_DIR=/path/to/svg node scripts/capture-docs.cjs --jaecoo` to capture the J5 dashboard gallery and run its layout checks without replacing the Chery Q screenshots. Both runs check long titles and labels at five widths in light and dark themes. Editor previews are captured separately. The Chery Q warning preview includes a synthetic open sunroof and shows the roof marker.

Run `node scripts/check-j5-paint.cjs` to check panel coverage, protected details and transparency in Chromium without writing screenshots.

Use `MDI_DIR=/path/to/svg node scripts/capture-docs.cjs --omoda` to capture the OMODA E5 gallery and test its card layouts.

## Trip graphs

Run `TRIP_GRAPH_SCREENSHOTS=docs/screenshots node scripts/check-trip-graphs.cjs` to capture the graph cards with synthetic data. The script also checks shared requests, trip navigation, focus, styling and layout in Chromium. The editor screenshots use the genuine Home Assistant 20261223.0 components and dark-theme styles with synthetic device data. All graph and editor previews use a 420 CSS pixel card width at 2× resolution. The three Analysis captures share a canvas. The comparison captures show the default and temporarily selected states. Editor crops show native Appearance controls with their effective labels. Frames follow the content height. The README top-aligns the images.

## Trip Comparison mobile regression

The [before](trip-consumption-mobile-before.png) and [after](trip-consumption-mobile-after.png) captures use the same five synthetic trips, dark theme and 320 CSS pixel card width at 2× device scale. The before capture uses the original RC3 bundle.

```sh
git show a25e260:dist/ha-carlinko-cards.js > /tmp/carlinko-mobile-before.js
npm run build
CONSUMPTION_BASELINE=/tmp/carlinko-mobile-before.js CONSUMPTION_SCREENSHOTS=docs/screenshots node scripts/check-consumption-mobile.cjs
```

Run the script without the environment variables to check responsive layouts and interactions without writing images.

The Trip Analysis selector captures use the same 20 fictional trips. The desktop baseline uses Chromium's in-page native select picker for screenshot capture. The desktop and mobile results show the actual bounded menu. The colour captures show the native Home Assistant Vehicle Card editor for each model.

[Trip selector before](trip-selector-desktop-before.png) · [Desktop after](trip-selector-desktop-after.png) · [Mobile after](trip-selector-mobile.png)

[Chery Q EV colours](colour-chery_q_ev.png) · [Jaecoo J5 EV colours](colour-jaecoo_j5_ev.png) · [OMODA E5 colours](colour-omoda_e5.png)

## Shared card styling

The [before-and-after comparison](card-styling/README.md) shows all five cards in both themes, three narrow vehicle scenarios and mobile and wide trip layouts. The wide Trip Analysis render uses CSS equivalent to Card-mod customisation. The fixture checks computed styles and container widths without requiring a live Home Assistant or Card-mod installation.

```sh
git show 01b27fe:dist/ha-carlinko-cards.js > /tmp/carlinko-styling-before.js
npm run build
MDI_DIR=/path/to/svg node scripts/check-card-styling.cjs /tmp/carlinko-styling-before.js docs/screenshots/card-styling
```
