# Vehicle Condition Card

Use `custom:chery-condition-card`. Choose a CarLinko device or manually map sensors in the visual editor. There are no required sensors. Supply tyre pressure and temperature for each position, with optional lock, boot, door, window, climate, auxiliary voltage, location and last-reading inputs. Unconfigured or unavailable values appear as unknown.

The top-down Chery Q scene supports automatic driveway lighting based on `sun.sun`, explicit day or night, and studio (`background: auto|day|night|studio`). Select preset or custom paint in Appearance. The native colour picker adjusts paint without controlling a light entity. Reflections and shadows vary by scene.

Pressure display supports bar, kPa and psi. Temperature display supports °C and °F. Configure warning thresholds and display settings in the editor. Manual entity keys use the wheel or door position, for example `pressure_front_left`, `temperature_front_left`, `door_front_left` and `window_front_left`.
