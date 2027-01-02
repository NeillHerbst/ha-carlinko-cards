# Styling CarLinko Cards

All five cards inherit Home Assistant theme settings. Add CarLinko custom properties to a theme or use Card-mod to apply overrides to individual cards. Custom properties on the card host inherit into its open shadow root. Set theme properties under `frontend.themes` without the leading `--`.

Use `::part()` from outside the shadow root. Inside the card's shadow root, target descriptive classes such as `.metric-distance`. In a Card-mod stylesheet applied inside the card, `:host` sets inherited overrides and class selectors target individual elements. Existing classes, parts and data attributes are still available. The internal `--cl-*` properties are implementation details.

See the [light and dark styling comparison](screenshots/card-styling/README.md) for renders of all five cards with synthetic data.

## Shared properties

Explicit CarLinko overrides take precedence over the Home Assistant theme and the built-in defaults below. Values are standard CSS lengths or colours.

| Property | Default or theme fallback | Applies to |
| --- | --- | --- |
| `--carlinko-card-radius` | HA card border radius, then 20px | All cards |
| `--carlinko-card-padding` | 16px. The Condition scene uses less at very narrow widths. | All cards. Vehicle artwork continues to fill the card width. |
| `--carlinko-card-background` | HA card background, then theme card background, then dark grey | All cards, including the lower artwork fade |
| `--carlinko-title-font-size` | 16–22px according to card width | All cards with a visible title |
| `--carlinko-section-title-font-size` | 14px | Overview consumption heading, Trips section headings, and graph headings |
| `--carlinko-label-font-size` | Responsive, typically 9–12px. The Condition labels can grow to 15px. | Metric labels and Condition tyre labels |
| `--carlinko-value-font-size` | Responsive, typically 13–23px. The Condition pressure readouts use their own scale. | Metric tiles and Condition pressure and indirect tyre status |
| `--carlinko-unit-font-size` | Responsive, typically 8–11px. Condition pressure units can grow to 13px. | Metric tiles and tyre pressure units |
| `--carlinko-primary-text-color` | HA primary text, then off-white | Text on the card surface |
| `--carlinko-secondary-text-color` | HA secondary text, then grey | Supporting text on the card surface and graph defaults |
| `--carlinko-tile-background` | HA secondary background, then translucent grey | Metric tiles and history refresh buttons. Charging tiles tint this background green. |
| `--carlinko-tile-radius` | 12px | Metric tiles and history refresh buttons |
| `--carlinko-tile-gap` | 8px, reduced on narrow Trips cards | Overview tile groups and trip summary tiles |
| `--carlinko-success-color` | HA success colour, then green | Active charging, completed charging, normal condition accents, and favourable consumption bars |
| `--carlinko-warning-color` | HA warning colour, then amber | Vehicle warnings and markers, and Trips warning tint |
| `--carlinko-critical-color` | HA error colour, then red | Low SOC and critical Condition readings |
| `--carlinko-info-color` | HA info colour, then blue | Driving, active trip badge, switch accent and default speed stroke |
| `--carlinko-neutral-color` | HA disabled text colour, then muted grey | Parked, unknown states and default unavailable consumption markers |
| `--carlinko-soc-color` | Champagne, `#c9b98f` | Overview battery fill and Trip Analysis SOC curve and cursor marker |
| `--carlinko-focus-color` | HA primary colour, then blue | Keyboard focus including the Overview image's inset outline and comparison bars |

Readings and badges over artwork use scene-friendly text colours. Condition markers and tyre severity colours on the image use the explicit semantic override or a bright built-in fallback for contrast. The stationary Ready status retains its teal accent. Keep text legible against both daytime and nighttime backgrounds when overriding colours.

The [trip graph styling guide](trip-graph-styling.md) lists all graph-specific overrides and their parts. Specific graph settings such as `--carlinko-speed-color` and `--carlinko-consumption-good-color` take precedence over the shared information and success defaults. The above-average consumption colour remains amber.

## Public selectors

| Card | Classes and parts |
| --- | --- |
| All | `ha-card` and `.card-title` with `card` and `title` parts, where the title is visible. Use the `content` part for the card content. Graph cards expose a separate content wrapper. |
| Vehicle Overview | `.vehicle-artwork`, `.vehicle-image`, `.vehicle-status-badge`, `.charging-power-badge`, `.range-value`, `.range-source`, `.battery-details`, `.battery-soc`, `.remaining-energy`, and `.battery-progress-bar`. The badge parts are `vehicle-status` and `charging-power`. The other items have matching parts. |
| Vehicle Overview metrics and warnings | `.charging-metrics`, `.consumption-metrics`, `.additional-metrics` also have matching parts. Use `.charging-metric`, `.consumption-metric` or `.additional-metric` for the tiles, and `metric-charging`, `metric-consumption` or `metric-additional` for the corresponding parts. `.vehicle-warnings`, `.vehicle-warning` and `.vehicle-diagnostics` expose the `warnings`, `warning` and `diagnostics` parts. |
| Vehicle Condition | `.vehicle-scene`, `.top-view-image`, `.vehicle-condition-field` and `.tyre-front-left`, `.tyre-front-right`, `.tyre-rear-left`, `.tyre-rear-right`. Readings expose `.tyre-pressure`, `.tyre-temperature` and `.tyre-status` with matching parts. |
| Vehicle Condition markers and chips | `.opening-marker`, `.door-marker`, `.window-marker`, `.sunroof-marker`, `.lock-status`, `.location-status`, `.climate-status` and `.auxiliary-battery-voltage` have matching parts. `.boot-warning-marker` exposes `boot-marker`, while `.vehicle-warnings` and `.vehicle-diagnostics` expose `warnings` and `diagnostics`. |
| CarLinko Trips | `.trip-summary`, `.recent-trips`, `.trip-table`, `.trip-date`, and `.history-refresh`, with matching parts. The summary tiles also have `metric-distance`, `metric-consumption`, `metric-duration` and `metric-average-speed` classes and parts. |
| Trip Analysis and Trip Consumption Comparison | `.history-refresh` exposes `history-refresh`. The [graph guide](trip-graph-styling.md#public-classes-and-shadow-parts) lists the remaining graph and selector hooks. |

The four cards with metric tiles expose the `.metric-tile`, `.metric-label`, `.metric-value` and `.metric-unit` classes and matching parts. Use `::part(metric-tile metric-distance)` to target a part that has both names. Inside a shadow root, `.metric-distance .metric-value` targets just the numerical reading. Part selectors do not cross into descendants.

## Card-mod examples

### Card corners, padding, metric tiles and typography

```yaml
type: custom:chery-trips-card
card_mod:
  style: |
    :host {
      --carlinko-card-radius: 24px;
      --carlinko-card-padding: 18px;
      --carlinko-tile-background: #344655;
      --carlinko-tile-gap: 10px;
      --carlinko-value-font-size: 18px;
    }
    .trip-table .trip-date {
      font-weight: 650;
    }
```

### Vehicle SOC, warning colour and an individual consumption reading

```yaml
type: custom:chery-car-card
card_mod:
  style: |
    :host {
      --carlinko-warning-color: #ffa866;
      --carlinko-soc-color: #caaa72;
    }
    .consumption-metric:first-child .metric-value {
      color: var(--primary-color);
    }
```

This styles the first configured consumption tile. Reordering those tiles changes which tile the rule matches.

### An individual tyre

```yaml
type: custom:chery-condition-card
card_mod:
  style: |
    .tyre-front-left .tyre-pressure {
      font-variant-numeric: tabular-nums;
      text-decoration: underline;
    }
```

### Trip graph colours

```yaml
type: custom:carlinko-trip-analysis-card
card_mod:
  style: |
    :host {
      --carlinko-speed-color: #78d4ee;
      --carlinko-speed-fill-color: #78d4ee26;
      --carlinko-soc-color: #ecc68a;
    }
```

For an external stylesheet that targets the public parts directly, use a rule such as `chery-condition-card::part(tyre-front-left)`. In Chromium the fixture verifies both inherited variables and real computed styles from class rules and `::part()` selectors. It uses synthetic telemetry. A live Card-mod installation was outside the test.
