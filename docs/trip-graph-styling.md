# Styling the trip graph cards

See the [shared styling guide](card-styling.md) for all five cards, property defaults and additional Card-mod examples.

Both graph cards inherit Home Assistant theme colours and accept the following custom properties through a theme or Card-mod. The properties work on the card host and inherit into the open shadow root. Dashboard screenshots use synthetic Recorder data.

| CSS property | Purpose |
| --- | --- |
| `--carlinko-card-radius`, `--carlinko-card-padding`, `--carlinko-card-background` | Card shape, padding and surface |
| `--carlinko-tile-background`, `--carlinko-tile-radius`, `--carlinko-tile-gap` | Summary tile surface, shape and space between tiles |
| `--carlinko-title-font-size`, `--carlinko-label-font-size`, `--carlinko-value-font-size`, `--carlinko-unit-font-size` | Typography hierarchy |
| `--carlinko-speed-color`, `--carlinko-speed-fill-color`, `--carlinko-soc-color` | Speed stroke, speed area and SOC stroke |
| `--carlinko-consumption-good-color`, `--carlinko-consumption-high-color`, `--carlinko-consumption-unavailable-color` | Consumption bars at or below average, above average, and unavailable markers |
| `--carlinko-chart-grid-color`, `--carlinko-chart-axis-color`, `--carlinko-chart-average-color` | Grid, axis text and cursor, and average reference line |
| `--carlinko-chart-tooltip-background`, `--carlinko-chart-height` | Inspection readout surface and SVG height |

## Public classes and shadow parts

The `ha-card` carries `.trip-analysis-card` or `.trip-consumption-card`. Shared classes include `.card-header`, `.card-title`, `.metrics-grid`, `.metric-tile`, `.metric-label`, `.metric-value`, `.metric-unit`, `.chart-container`, `.chart-title`, `.chart-grid`, `.chart-axis`, `.axis-label`, `.average-line`, `.chart-tooltip`, `.chart-legend`, `.diagnostics` and `.empty-state`.

Analysis also exposes `.trip-selector`, `.trip-navigation`, `.speed-chart`, `.speed-line`, `.speed-area`, `.soc-chart`, `.soc-line` and `.chart-cursor`. Comparison exposes `.consumption-chart` and `.consumption-bar` with `.good`, `.high` or `.unavailable` modifiers.

Host-level selectors can use `::part()` with `card`, `header`, `title`, `content`, `trip-selector`, `metrics`, `metric-tile`, `metric-label`, `metric-value`, `metric-unit`, `speed-chart`, `soc-chart`, `consumption-chart`, `chart-tooltip`, `history-refresh` and `diagnostics` where present. Class selectors apply inside the shadow root.

Metric tiles also expose stable classes and matching shadow parts. Target `.metric-distance`, `.metric-consumption`, `.metric-duration`, `.metric-average-speed`, `.metric-average`, `.metric-best-trip` and `.metric-total-distance` independently of tile labels or visibility. The summary groups use `.trip-analysis-metrics` and `.trip-consumption-metrics` with matching parts. Use `.speed-section`, `.soc-section`, or `.consumption-section` and their corresponding parts for individual chart sections. The `previous-trip`, `next-trip`, and `trip-list` parts target the trip controls.

The analysis intersections expose `.speed-cursor-marker` and `.soc-cursor-marker` as classes and shadow parts. They inherit the existing speed and SOC colour variables. The comparison chart exposes `.trip-date-label` and `.trip-distance-label` for its two label rows, and `.weighted-average-legend` and `.weighted-average-sample` as classes and parts. Use `.trip-bar[aria-pressed="true"] .bar-hit` to style a temporarily selected bar.

## Native theme example

Define theme properties under Home Assistant's `frontend.themes` and select the theme for your dashboard or profile.

```yaml
frontend:
  themes:
    CarLinko Night:
      modes:
        dark:
          carlinko-speed-color: "#63ddcc"
          carlinko-speed-fill-color: "#63ddcc26"
          carlinko-soc-color: "#dcc3f2"
          carlinko-tile-background: "#253940"
          carlinko-chart-height: "160px"
```

## Card-mod example

```yaml
type: custom:carlinko-trip-consumption-card
battery_kwh: 56
card_mod:
  style: |
    ha-card {
      --carlinko-consumption-good-color: #76c9a2;
      --carlinko-consumption-high-color: #d3ad62;
      --carlinko-card-padding: 12px;
    }
    .metric-total-distance .metric-value {
      color: var(--primary-color);
    }
    .consumption-section .average-line {
      stroke-width: 2;
    }
```

The Chromium fixture verified inherited properties, stable graph elements and class-based styling. A live Card-mod installation was outside that test.
