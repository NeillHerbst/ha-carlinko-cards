# CarLinko Trip Consumption Comparison Card

Install the shared bundle through [Home Assistant Marketplace](../README.md#home-assistant-marketplace) and add **CarLinko Trip Consumption Comparison Card**. Bars run from oldest to newest. Select a bar to see trip start time, distance, consumption, duration and average speed. Use a click, tap, or Enter or Space while the bar is focused. Left and right arrow keys move focus. Details disappear after 10 seconds. Select the same bar again, click outside the chart, or press Escape to dismiss them sooner.

Consumption figures estimate driving energy from SOC drop and configured usable battery capacity.

- **Average** divides the sum of estimated driving energy by the sum of valid trips' distance, then scales to kWh/100 km or kWh/100 mi.
- **Best Trip** is the lowest valid consumption among the displayed completed trips.
- **Total Distance** includes every displayed completed trip, including those with unavailable consumption.

Green bars meet or beat the distance-weighted average. Amber bars are above it. A dashed grey bar and its accessible description identify unavailable consumption. The **Weighted Average** legend appears when a valid reference line is visible. Dates and distances shorten on narrow cards. Dense charts show fewer labels while keeping each bar available for selection. When the plot needs more room, it displays a horizontal scroll hint. Selected trips show the full date, distance and consumption.

```yaml
type: custom:carlinko-trip-consumption-card
battery_kwh: 56
recent_trip_count: 7
units: metric
labels:
  average: Average
  best: Best Trip
  total_distance: Total Distance
display:
  average_line: true
  bar_value_labels: true
```

The comparison uses the same device picker, sensor overrides, history period, timing, units, optional usable capacity, and collapsed Advanced Reconstruction Settings as the [Trip Analysis Card](trip-analysis-card.md#settings). Set `name` to customise the default **Trip Consumption** heading or set `show_title: false` to hide it. Use `recent_trip_count` from 1 to 30 (default 5). The reference line defaults to visible and bar value labels default to hidden.

Set `display.average`, `display.best`, or `display.total_distance` to `false` to hide an individual tile. Each tile label can be changed separately. With no usable battery capacity or insufficient readings, the consumption tiles show an em dash. Total distance remains available for reconstructed trips.

Trips recovered after [delayed charging status](trips-card.md#delayed-charging-status) count once. If their driving SOC baseline is ambiguous, their distance still counts toward Total Distance. Completed-trip totals can change after accepted late odometer or SOC readings. See [trip reconstruction](trips-card.md) for telemetry and Recorder limitations, and the [styling guide](trip-graph-styling.md) for colours and typography.

**Advanced State Interpretation** supports the same additive and legacy replacement lists as the Trips Card. [Shared state defaults and custom values](vehicle-states.md)
