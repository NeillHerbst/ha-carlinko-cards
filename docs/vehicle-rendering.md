# Vehicle card rendering

The Vehicle and Vehicle Condition cards keep their `ha-card`, styles and scene containers mounted. Home Assistant state updates are compared against the configured and discovered entities, including attributes used by the cards. Changes to those inputs run the existing display calculations. Only the affected HTML regions are replaced. For example, a pressure update can replace one tyre block without replacing the other tyres, artwork or diagnostics. Entering or leaving the Vehicle Card's no-device screen can still rebuild its shell.

Prefer adding a new region at the nearest stable container in the card. Keep the existing class names, native elements and delegated event handlers. Interactive elements use a semantic `data-focus-key` independent of `data-e` and `data-toggle`. Give distinct actions distinct keys even when they share an entity. Repeated tiles use their configured identity, with an occurrence number only for identical entries. After replacement, the card restores focus to the matching key only if the update lost focus from that card and nothing else has taken it. If the matching action disappears, focus is left where the browser puts it.

## Clocks and diagnostics

Reading age and stale styling update separately from the scene. The Vehicle Card also updates its Ready at value and accessible label in place. Each card schedules one timeout for its next visible age change, stale threshold or Ready at minute. An unknown reading does not start an age timer. Warning-only diagnostics wait for the threshold, and hidden Condition diagnostics do not schedule work. Timeouts use the actual clock and reading timestamp, so a delayed callback catches up in one update. Disconnecting cancels pending work. Reconnecting recomputes the current display immediately.

## Artwork

A paint request is keyed by the artwork source and its relevant model, scene, colour and lighting inputs. Unchanged requests leave the current image or canvas mounted. The Vehicle Card keeps one painted display canvas per instance. The Condition Card keeps its two most recent encoded paint results, which lets it reuse day and night variants. Neither cache retains decoded reference images or uses object URLs.

On a cache miss, the original artwork is the fallback while the requested colour is processed. The request must still be current and its target mounted after decoding finishes. A newer scene, colour or model selection, a switch to the default paint colour, or disconnecting invalidates older work. After a decode or paint failure, the original stays visible while the card retries after 500 ms, then after another 1,000 ms if needed. The third failure logs one warning and stops retries. Sensor updates respect the cooldown and do not restart the retry budget. A new artwork request or reconnection starts a fresh budget. Disconnecting or superseding a request cancels its pending retry. Failed results never enter the cache. User-supplied local images bypass painting.

## Reproduce the benchmark

Use Chromium and make Playwright available to Node. Run from the repository root. The script accepts an optional bundle path for comparing revisions.

```sh
git show 55012c2:dist/ha-carlinko-cards.js > /tmp/carlinko-render-baseline.js
npm run build
node scripts/measure-vehicle-render.cjs /tmp/carlinko-render-baseline.js
node scripts/measure-vehicle-render.cjs
node scripts/check-vehicle-render.cjs
```

The benchmark uses synthetic Home Assistant data and a paused Chromium clock. It excludes initial render and paint. It advances 60 seconds for diagnostics and applies 20 updates for each other scenario. `draws` counts calls to the whole-card display calculations. `shadowWrites` counts shadow-root HTML replacements, and `imageRemovals` counts observed removals, including temporarily detached canvases even when the same canvas returns. `decodeCalls` counts explicit calls to `HTMLImageElement.decode()`. Chromium can also decode images implicitly on the baseline. `paintCalls` counts canvas pixel writes from recolouring. Renderer task times include the fixture and browser work and vary by machine and resource timing.

The browser regression uses bundled cards, real DOM and canvas, and synthetic Home Assistant data. Use a live dashboard separately when investigating Home Assistant host behaviour or real-device performance.
