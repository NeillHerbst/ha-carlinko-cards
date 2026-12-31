# Chery Q Trips Card v0.1.5

A standalone Home Assistant dashboard card that reconstructs trips from recorded vehicle sensor history. It shows
only the current/last trip and a configurable number of recent completed trips. It does not
create sensors or write a trip database, and it only runs while the dashboard is open.
Compatible Home Assistant sensors can come from any integration.

## Changes in v0.1.5

- Current / Last Trip shows four equally sized tiles in one row: Distance,
  Consumption, Duration and Average Speed. Energy Used and Moving Speed
  are no longer displayed or available as label overrides. The internal
  SOC-based consumption and reliability calculations remain unchanged.
- Recent Trips count is configurable in Display Options (1–30, default 5).
  Editing the count reuses reconstructed history without fetching again.
  Only available completed trips within Recorder retention and the selected
  history window can be displayed.
- Removed the explanatory footer beneath the recent-trip table. Reduced
  confidence still uses a tilde (~); unavailable estimates display a dash.
  On desktop, timing/speed confidence also has a hover tooltip. Necessary
  input and history-read errors remain visible at the top of the card.

## Changes in v0.1.4

- Removed the external trip-entity source and its related editor fields,
  settings, parsing and display logic. Recorder reconstruction is now the
  only source. Raw vehicle sensors can still come from any compatible
  integration; CarLinko device discovery is optional.
- The visual editor now has Vehicle Sensors, Reconstruction Settings,
  Display Options and Label Overrides.
- Existing reconstruction configurations continue to work without changes.
  Older `source: reconstruct` keys are optional and ignored. If you used
  external trip entities, configure the five raw sensors and battery capacity.
  Obsolete source and external configuration fields are cleared on the next
  visual-editor change.
- Replayed the supplied history CSV and verified identical reconstructed
  distances, energy estimates, timing and reliability flags to v0.1.3.

## Changes in v0.1.3

- Detect late trip starts using movement and odometer advance before or in
  the ignition-on acquisition. Flag observed duration and speed as reduced
  confidence rather than inventing earlier departure times.
- Compare the odometer distance with the distance implied by recorded speed.
  Suppress implausible speed estimates, including the recovered 2 km trip's
  previously displayed 114 km/h moving speed.
- Display a tilde (~) for timing/speed values with reduced confidence and a
  dash for unavailable or implausible values. The recent-trips table follows
  the same convention.
- Replayed the supplied five-entity CSV (42.5 kWh configuration): latest
  trip 16 km, 2.125 kWh, 13.28 kWh/100 km, ~17 min, ~56 km/h average,
  ~57 km/h moving. The 2 km delayed-start trip retains distance and SOC
  consumption but no longer shows an unsupported moving speed.

## Changes in v0.1.2

- Group different entity changes within 250 milliseconds as one telemetry
  acquisition, preserving the previous parked odometer and SOC at trip start.
- Distance reconstruction no longer requires recorded SOC for a speed-confirmed
  lead-in. Energy and consumption remain unavailable if SOC is missing.
- Verified against the supplied recorded history: the latest trip correctly
  covers 16 km rather than 14 km. Its first odometer and speed readings were
  recorded 1 ms before ignition-on. Recorded duration and average speed can
  still differ from the actual trip if the first report arrives after departure.

## Changes in v0.1.1

- Recent Trips table now includes the completion date and local time (start
  timestamp as fallback).
- Duration uses a separate numeric value and `min` unit, like other metric tiles.
- Removed Since Charge, Rolling Consumption, Period Statistics and Trip A/B from
  the card, calculations and visual editor. Existing YAML can retain those
  unused legacy fields without causing an error.
- Trip reconstruction accepts a bounded late odometer correction for up to six
  minutes after ignition-off (previously two). A short, speed-confirmed
  lead-in before delayed ignition-on can also retain the earlier baseline.
- Both changes are regression-tested with synthetic delayed telemetry.
  The observed 14 versus 16 km case was subsequently verified in v0.1.2.

## Install or upgrade

1. Copy `chery-trips-card.js` to `/config/www/`, replacing the draft if installed.
2. In Settings → Dashboards → Resources, add or update the JavaScript module:
   `/local/chery-trips-card.js?v=0.1.5`.
3. Reload the dashboard. Add the “Chery Q Trips Card” via the card picker
   or select Manual and enter:

```yaml
type: custom:chery-trips-card
```

The visual editor has collapsible vehicle sensor, reconstruction, display
and label groups. This reference describes the original standalone release. For the current
bundle, see [Home Assistant Marketplace installation](../../README.md#home-assistant-marketplace).

## Reconstruct from Recorder

Select a CarLinko device to discover matching entities when available.
Manual entity selections override discovery, including use of another vehicle
integration. Enter usable battery capacity explicitly.

Example (replace all example IDs and capacity with actual values):

```yaml
type: custom:chery-trips-card
name: Vehicle Trips
battery_kwh: 42.5
history_days: 10
recent_trip_count: 5
minimum_trip_km: 2
refresh_minutes: 2
late_update_minutes: 6
units: metric
entities:
  odometer: sensor.chery_q_odometer
  speed: sensor.chery_q_speed
  soc: sensor.chery_q_soc
  ignition: binary_sensor.chery_q_ignition
  charging: binary_sensor.chery_q_charging
```

The required sensors are odometer, speed, traction battery SOC, ignition/HV
Ready and **active** charging status. A cable-connected binary sensor is not
sufficient. The visual editor allows comma-separated active and inactive state
values for ignition and charging, with unknown values remaining unknown.
Fallback distance/speed units can be provided if an entity lacks a recorded
unit. Metric and imperial sources are normalized internally.

The card starts a candidate trip after a known parked state and ignition-on
while charging is inactive. Movement confirms the candidate. Ignition-off
closes the trip, including stationary time with ignition on. A short
speed-confirmed lead-in (up to 120 seconds) before ignition-on can be included
when a known parked baseline is present and speed stays positive. Charging
prevents trip detection, and unknown ignition/charging invalidates a candidate.
The first open trip at the history boundary is excluded because its start is
unknown. Completed trips below the minimum distance are excluded. Odometer
rollback and implausible average speeds are rejected, except that a detected
delayed-start trip with usable odometer distance can retain the distance while
suppressing its impossible apparent average speed.

The late odometer correction window defaults to six minutes, adjustable from
zero (disabled) to ten. It can accept a total of up to 5 km of positive
odometer updates after ignition-off while parked, not charging, with no new
movement/ignition or unknown-state boundary. It does not extend the trip
duration. A nearby delayed SOC decline within 60 seconds of an accepted late
odometer reading can be associated with it. A standalone parked SOC decrease
is not treated as driving consumption. These heuristics can still be wrong
when telemetry is delayed or missing.

Energy is estimated as usable capacity × net SOC drop / 100. Consumption is
estimated energy / distance × 100. Zero/negative SOC drop or unavailable SOC
does not invent a zero consumption value. Average speed includes stops;
moving speed uses recorded speed changes, with a configurable upper bound on
unsupported intervals (default five minutes). When coverage is insufficient
moving speed is unavailable. Moving speed and energy are retained internally
for analysis and consumption calculation but are not displayed as tiles in v0.1.5.

### Timing and speed reliability

- A positive speed with an odometer increase in the first acquisition,
  or in a speed-confirmed lead-in, indicates a possible late start.
  Ignition-off while moving/unknown, or a charging-forced end, also lowers
  timing confidence. Recorded duration is not extrapolated backwards.
- A step-wise integral of recorded speed over supported intervals is compared
  with odometer distance. A discrepancy greater than the larger of 1 km or
  25% of the trip distance lowers speed confidence. The odometer remains the
  distance source. Missing/overlong moving-speed intervals lower average-speed
  confidence and suppress moving-speed estimates.
- Speed estimates greater than observed peak speed plus the larger of
  10 km/h or 15% of that peak are suppressed when a positive peak is known.
  The 250 km/h plausibility ceiling also applies. These tolerances are fixed
  heuristics to allow for whole-kilometre odometer steps and sparse updates.
- A plain value means no reliability warning was detected; it does not
  guarantee accuracy. A tilde (~) indicates reduced confidence, and a dash
  indicates unavailable or unsupported values. This uses the existing
  metric tiles and recent-trips table, without new card sections. The footer
  is omitted in v0.1.5; reduced and insufficient values have a title tooltip.
- Speed integration uses held state between changes, not a continuous
  speed trace. A missing or delayed report can evade the checks.

The card requests Home Assistant's history endpoint via the authenticated
frontend session, in three-day batches on initial load and incremental updates
every two minutes thereafter. The default history limit is ten days,
configurable up to 30, but actual Recorder retention and entity exclusions
determine available data. Results are estimates, not a permanent record.

Reference: https://developers.home-assistant.io/docs/api/rest/

## Verification

`node test-trips.cjs` runs local fixture tests using a mocked HA environment.
Coverage includes the four-tile layout markup, variable recent-trip count,
no explanatory footer, simplified editor, legacy configuration compatibility,
trip boundaries, charging exclusion,
late readings, a synthetic 14-to-16 km correction, date/time display, duration
formatting, missing data, near-simultaneous sensor updates, timing/speed confidence, delayed-start and
missing-coverage cases, and unit normalization.
The subsequent five-entity history export was replayed locally to verify distance,
SOC-based estimates and confidence flags. These are not independent measurements
of energy or actual journey times. Live Home Assistant testing and visual verification at mobile widths remain outstanding.

The existing range and condition cards are unaffected.
