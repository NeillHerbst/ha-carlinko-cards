# Vehicle packs

The Vehicle Card and Condition Card use the shared registry in [vehicle-packs.js](../src/vehicle-packs.js). Each card reads its own `vehicle_model` setting. The default is `chery_q_ev`. Select `jaecoo_j5_ev` for the J5 or `omoda_e5` for the E5.

A pack defines the display name, supported side-view scenes and fallback, top-down art, default paint and available colour options. It also defines paint masks, tyre and marker placement, and night lighting adjustments. The renderer chooses operational status before looking up the artwork. Both the J5 and E5 use their home or away image for charging, and its away scene for driving. When stationary with unknown location, they use the home image without reporting a home location. The Condition Card shares the existing backgrounds across packs.

To contribute a model, pick a unique identifier, provide redistributable side and transparent top-view assets, and add its definition to the registry and its asset paths to the build script. Trace masks against each source frame and exclude glass, visible trim, lights, logos, tyres, and the surrounding scene. Check front/rear warning placement visually alongside the tyre readings at different card widths. Verify model-specific paint names with the applicable regional EV manufacturer or distributor source. Record source and permissions in the [attribution guide](attribution.md), then run the build, tests and browser capture. Use the [existing contribution process](../CONTRIBUTING.md).

## Jaecoo artwork and paint

The five supplied images are AI-generated approximations. Choose **Original Artwork** to keep the supplied colours, **White**, **Silver** or **Black** for a standard display colour, or **Custom** for the colour picker. These options do not represent verified factory finishes.

| Asset | Dimensions | Bytes |
| --- | --- | ---: |
| Home day | 1120 × 630 | 73,936 |
| Home night | 1120 × 630 | 63,152 |
| Away day | 1120 × 630 | 113,268 |
| Away night | 1120 × 630 | 104,268 |
| Transparent top view | 425 × 850 | 47,486 |
| **WebP total** | | **402,110** |

The build embeds these WebPs into the single dashboard JavaScript resource. The same top view is used in all three Condition Card backgrounds. Mask paths are compact vector data traced against each scene. No extra dashboard resources or runtime image requests are needed.

## Jaecoo gallery

<img src="screenshots/j5-car-home.webp" width="285" alt="Parked at home during the day">
<img src="screenshots/j5-car-home-night.webp" width="285" alt="Parked at home at night">
<img src="screenshots/j5-car-away-day.webp" width="285" alt="Parked away from home">
<img src="screenshots/j5-car-ac-night.webp" width="285" alt="Active AC charging with the home night scene">
<img src="screenshots/j5-car-driving.webp" width="285" alt="Driving with the away scene">
<img src="screenshots/j5-car-custom-night.webp" width="285" alt="Dark blue custom paint on the home night scene">
<img src="screenshots/j5-condition-day.webp" width="285" alt="Daytime driveway showing door, window, boot and tyre warnings">
<img src="screenshots/j5-condition-night.webp" width="285" alt="Top-down J5 EV on the nighttime driveway">
<img src="screenshots/j5-condition-studio.webp" width="285" alt="Top-down J5 EV in the studio">
<img src="screenshots/j5-condition-custom.webp" width="285" alt="Custom blue paint in the Condition Card studio">
<img src="screenshots/editor-colour.webp" width="285" alt="Jaecoo J5 EV model selection and custom colour picker">

## OMODA E5 artwork and paint

The five supplied renders depict the original-generation E5. Their display colours are approximate. The side views use home or away imagery for charging and plugged-in idle, and the away scene for driving. Stationary vehicles with unknown location use driveway imagery while the status badge omits the location. The overhead view shares the existing driveway and studio backgrounds and uses model-specific marker positions. Direct tyre pressure and indirect tyre status follow the available sensor inputs.

| Asset | Dimensions | Bytes |
| --- | --- | ---: |
| Home day | 1120 × 630 | 89,688 |
| Home night | 1120 × 630 | 70,596 |
| Away day | 1120 × 630 | 126,212 |
| Away night | 1120 × 630 | 112,604 |
| Transparent top view | 425 × 850 | 52,228 |
| **WebP total** | | **451,328** |

Choose **Original Artwork**, **White**, **Silver**, **Black** or **Custom** in the native visual editor. The masks recolour body panels and mirror caps while preserving the roof, glass and trim. See the [README preview](../README.md#omoda-e5-preview) and the additional [driving](screenshots/e5-car-driving.webp), [custom paint](screenshots/e5-car-custom-night.webp), [night driveway](screenshots/e5-condition-night.webp) and [studio](screenshots/e5-condition-studio.webp) captures.
