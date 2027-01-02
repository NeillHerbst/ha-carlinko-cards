# CarLinko Trip Analysis Card

Choose **CarLinko Trip Analysis Card** in the dashboard editor after installing the shared bundle through [Home Assistant Marketplace](../README.md#home-assistant-marketplace). The card follows the latest completed trip until you choose an older one. If Recorder no longer covers the selected trip, the card returns to the latest.

The selector lists trips newest first. Scroll the menu to reach older trips, or use the arrow buttons beside it. On keyboards, use Up, Down, Home or End in the menu, then Enter or Space to select. Escape dismisses the menu and returns focus to the selector. Browsers without popover support use their built-in select menu.

Speed and battery SOC share an elapsed-time axis. The SOC axis uses the recorded charge range for the selected trip.

- **Speed** uses a recent baseline reading when available, includes recorded zero speed, and breaks the trace when readings are unavailable or too far apart. It preserves peaks when reducing dense data for display.
- **Battery SOC** holds the last recorded state until Recorder reports a change. A valid earlier state can cover trip start. Constant SOC can appear as a horizontal line even when Recorder logs no new SOC during the drive. Explicit unknown or unavailable states break the trace. State-change history alone cannot tell whether an unchanged sensor has stopped reporting.
- **Trip boundaries** use the same acquisitions as the summary. The engine groups distinct sensor updates up to 250 ms apart and stops the group at the next transition of an already seen sensor. The graph shows accepted end readings at the end tick and the cursor reports their original offset in milliseconds. A charging acquisition is excluded. The Start legend labels any pre-drive SOC baseline that differs from the first recorded step. An SOC reading accepted through the separate late-update window is labelled as reported after the trip and appears only in the summary.

The shared cursor moves continuously with the pointer or touch. It shows each series’ last supported step at that elapsed time. A dot marks each available intersection. The cursor uses the plotted samples, including downsampled steps and valid starting baselines. A dash and a hidden marker indicate a gap or an unsupported interval.

Move the pointer or tap to inspect a reading. With either chart focused, use **Left**, **Right**, **Home** and **End**. **Escape** clears the cursor. The selector, summary and graphs follow the same trip.

```yaml
type: custom:carlinko-trip-analysis-card
name: Weekly drives
history_days: 10
battery_kwh: 56
display:
  average_speed_line: true
  battery_graph: true
labels:
  avg_speed: Average Speed
```

## Settings

Use **Vehicle and Data Sources** to pick a CarLinko device and set optional usable battery capacity. **Sensor Overrides** shows the selection for each input and distinguishes automatic from manual mappings. Ignition/HV Ready and active charging status are required, as are odometer, speed and traction battery SOC. Distance, duration and average speed still work without configured capacity. Consumption is estimated from SOC change, usable capacity and distance. It displays as an em dash when those inputs are insufficient.

| Configuration | Default | Purpose |
| --- | --- | --- |
| `name`, `show_title` | Trip Analysis, true | Card heading |
| `device`, `entities` | Auto when one compatible device is found | Choose a device or override specific sensors |
| `battery_kwh` | Unset | Usable capacity for consumption |
| `history_days`, `refresh_minutes`, `minimum_trip_km` | 10, 2, 2 | History window, refresh interval, and minimum completed distance |
| `units` | metric | Use `imperial` for miles, mph and kWh/100 mi |
| `display.speed_graph`, `display.battery_graph`, `display.average_speed_line` | true | Show the charts and average speed guide |
| `display.distance`, `display.consumption`, `display.duration`, `display.avg_speed` | true | Show individual summary tiles |
| `labels.distance`, `labels.consumption`, `labels.duration`, `labels.avg_speed` | Built-in metric names | Rename summary tiles |

### Advanced Reconstruction Settings

This collapsed editor group exposes the same reconstruction controls and defaults as the Trips Card. Set **Maximum speed interval for moving-time estimate** and **Late odometer update allowance** to adjust timing. Use **Odometer fallback unit** and **Speed fallback unit** when the recorded entities omit their units. Use the four comma-separated **Ignition** and **Charging** active and inactive fields for integrations with different state names.

Use the same reconstruction settings as the [Trips Card](trips-card.md#configuration-reference) to compare the same reconstructed journeys. All three trip cards share Recorder requests and reconstruction results for matching settings. A completed trip can gain distance or change its consumption when delayed readings arrive inside the acceptance window. The [shared recovery rules](trips-card.md#delayed-charging-status) can recover a trip when charging clears within six minutes and fresh movement confirms it. Recovered timing has reduced confidence, and ambiguous SOC leaves consumption unavailable. Recorder retention can also cut off required history, including the parked state before departure. See the [shared finalisation discussion](https://github.com/NeillHerbst/ha-carlinko-cards/issues/3).

For very dense histories, shorten the history period if the cache reaches its reading limit. See the [styling guide](trip-graph-styling.md) for theme variables and Card-mod examples.

**Advanced State Interpretation** supports the same additive and legacy replacement lists as the Trips Card. [Shared state defaults and custom values](vehicle-states.md)
