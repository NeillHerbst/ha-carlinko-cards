# CarLinko Trip Analysis Card

Choose **CarLinko Trip Analysis Card** in the dashboard editor after installing the shared bundle through [Home Assistant Marketplace](../README.md#installation). The card opens on the latest completed trip. Use the arrows or the timestamp menu to choose an older trip.

Speed and battery SOC share an elapsed-time axis. The SOC axis uses the recorded charge range for the selected trip. The graphs use recorded states. Breaks indicate unavailable readings or intervals longer than the configured speed gap. A point tooltip shows recorded values at that timestamp, so one trace may show a dash while the other has a reading. The SOC endpoints use the same boundaries and accepted late readings as the trip summary. SOC values retain the sensor's recorded precision.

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

Use **Vehicle and Data Sources** to pick a CarLinko device and set optional usable battery capacity. **Sensor Overrides** shows the selection for each input and distinguishes automatic from manual mappings. Ignition/HV Ready and active charging status are required, as are odometer, speed and traction battery SOC. Distance, duration and average speed still work without configured capacity. Consumption displays as an em dash when it cannot be estimated.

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

Use the same reconstruction settings as the [Trips Card](trips-card.md#configuration-reference) to compare the same reconstructed journeys. All three trip cards share Recorder requests and reconstruction results for matching settings. For very dense histories, shorten the history period if the cache reaches its reading limit. See the [styling guide](trip-graph-styling.md) for theme variables and Card-mod examples.
