# Screenshot provenance

The WebP gallery shows the actual cards from the development bundle at 408 CSS pixels and 2× device scale. The capture script uses fixed timestamps, fictional state changes and a mocked Recorder response. It supplies a minimal dark card host and renders Material Design Icons from the corresponding MDI SVG files. No private telemetry or Home Assistant editor mockups are included.

The older PNGs are previous browser captures. The earlier appearance previews described in the supplied screenshot reference are design references and do not appear in the gallery.

## Regenerate

1. Build the bundle with `npm run build`.
2. Make Chromium, Playwright and ImageMagick's `convert` available in your local tooling. Playwright is used only for this documentation task.
3. Place the named SVGs from [Material Design Icons](https://github.com/Templarian/MaterialDesign/tree/master/svg) in a local directory. The icon names are listed in the capture script.
4. Run `MDI_DIR=/path/to/svg node scripts/capture-docs.cjs` from the repository root. Set `CHROMIUM` if the executable is outside `/usr/bin/chromium`.
