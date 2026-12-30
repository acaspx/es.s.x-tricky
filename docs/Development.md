# Development guide

[Home](../README.md) · [Playtest log](Playtest.md) · [Release notes](Release-Notes.md)

Use Node 22.13 or newer. Run `npm start` for the local game and rooms. Run `npm run check` for syntax and regression tests. For the full input comparison, run `npm run --silent review:runs > runs.json`. The test uses simulated time and a fresh profile for each rider.

The Kestrel chapter lives in [world-tour.js](../src/world-tour.js). The [presentation layer](../src/tour-stage.js) owns the carousel, awards and progress indicators. Keep the event result independent of the menu and preserve prior saves when adding a new rider or course.

Use `node scripts/qa/line-review.cjs --ratings` to verify every Platinum target with eight riders against five rivals. This runs the full 120-event rotation in Assisted mode, reloads the profile between events and checks each individual finish. The regular comparison still emits 136 runs.

## Development

### Checking frame delivery in 0.40.0

Enable **Settings → Show frame rate** and run Quick Race. Use **3D · Full quality** for comparisons. Match the drawing-buffer dimensions, rider, lighting and course. Pause after a long carve and a big landing. The live counter uses elapsed animation intervals. The run summary separates game update, scene submission and HUD work from **Between frames**, the gap from the end of one measured draw to the next measured update. A normal gap includes time waiting for refresh. A very large gap can also include rendering, scheduling and other browser work. Each p95 describes a separate distribution. Adding them would be misleading.

- Run `npm run check` for physics, input and renderer invariants.
- Run `node scripts/benchmark.js --geometry --shared` for 445 positions per mountain, with the original daytime pack and Full quality. This models colour pass mesh submissions with camera culling, outside the timing benchmark.
- Run `node scripts/benchmark.js --shared --full --thread` for a full race on each course and `node scripts/benchmark.js --shared --carve --prizes --thread` for simultaneous six-rider edge changes and supers. Use Node 24 with thread timing support. These tests exclude rasterization, sound, browser UI and display.
- The optional `HEADED=1 GRAPHICS=full SECONDS_PER_RUN=60 npm run benchmark:browser` requires Playwright and Chromium on a graphics-enabled test machine. Use the reported device and size to compare runs. Confirm the course, check the frame distribution and repeat through the busiest sections. The benchmark uses an isolated profile with both bonus courses available. It enters Quick Race via the carousel.

On supported WebGL 2 devices, **GPU draw sample** times the commands inside the Three.js render call. Only the frame rate display enables it. One query can be in flight per context. It is checked after 12 frames and revisited later if the result is unavailable. The game discards disjoint results and samples from a different run. A missing row can mean unsupported timers, Classic mode or too few valid samples. The GPU figure excludes presentation, style and layout, audio and JavaScript outside the draw. See the [Whiteout investigation](Whiteout-Review.md) for the release measurements and the open hardware check.

### 0.23.0 gameplay checks

Run **npm run check** to exercise the whole game. The grid tests include a same-lip charge
comparison, a repeat separated by a filler trick, a late commitment and a full descent on
each mountain with two supers earned from empty bars. Run **npm run balance** for input
comparisons. **npm run benchmark** and **npm run stress** measure CPU update time only.

### 0.21.0 course and performance checks

The five new sectors each have two headwalls. Take the first cliff from Practice lines, choose Next line for High wire, then use a full run for the second cliff. To catch the descending rail, approach the middle of the second orange ramp at cruising speed. For a longer free fall, take a fast line off its shoulder.

| Mountain | Sector | Two drops | Full race CPU p95 | Samples over 16.67 ms | Six-rider stress p95 |
| --- | --- | --- | ---: | ---: | ---: |
| Kestrel Ridge | Timberline | 28 m / 34 m | 1.93 ms | 10 / 6,016 | 4.86 ms |
| Ember Canyon | Copper Works | 33 m / 39 m | 1.80 ms | 7 / 6,256 | 4.78 ms |
| Prism Heights | Neon Junction | 38 m / 45 m | 1.80 ms | 3 / 6,526 | 4.89 ms |
| Whiteout Pass | Ice Observatory | 42 m / 50 m | 1.43 ms | 3 / 6,283 | 3.65 ms |
| Talgar Lights | Alatau Basin | 46 m / 56 m | 1.70 ms | 2 / 6,067 | 4.41 ms |

One run of **npm run benchmark** measured 25 overruns in 31,148 samples. The maximum was 140.56 ms on Kestrel. With **node scripts/benchmark.js --stress --prizes --supers**, two of 1,620 samples went over budget. Both scripts measure two physics ticks and a scene update with a stand-in renderer. They exclude the GPU, HUD, audio and frame delivery. Expect variation between runs.

**Browser playback remains a release risk.** In the remote Chrome preview, Nova cleared Gold Tram with 53.3 m peak height and 4.08 s of air. High wire paid 1,610 points twice. On a Classic retry at 800 × 549, the reported rate was 2 FPS across 67 frames. Frame interval p95 was 633 ms, game update p95 was 3 ms and scene plus HUD p95 was 19.5 ms. The latter two measure synchronous work only and cannot explain the long intervals by themselves. Repeat on a physical desktop using Settings → Show frame rate, first in Auto and then Classic, with the same mountain, line and rider. Capture a browser performance trace to check scheduling, rasterization and presentation before attributing the stalls.

Run **npm run check** for the full regression suite. The suite covers rooftop clearances for all eight riders, the opening bypass for CPU rivals, suspended rails, collision resets, older challenge links, the Cup, online bounds and 71 camera samples per mountain in each renderer. The scene tests validate geometry and transforms without a live GPU.

The [0.18 gameplay and performance review](Night-Descent.md) covers the night descent, sound, rider reactions and six-rider desktop tests.

The [0.17 rider, course and rendering review](Rendering-Review.md) covers joint movement, board shapes, surface contact, memory and desktop timing diagnostics.

The [0.16 locker and rendering review](Locker-Review.md) covers six distinct riders, twelve signatures, the new prize gear benchmark and the remaining desktop frame delivery risk.

The [0.13 control study](Control-Study.md) covers Pro controls, edge changes, trick timing, medal targets and the six-rider performance measurements.

See the [0.18.0 play guide and performance review](Night-Descent.md) for Talgar Lights, audio changes, five-course measurements and unresolved rendering issues.

The [desktop release review](Desktop-Review.md) covers six-rider stress tests, frame delivery, gameplay balance, multiplayer and save recovery. Use `npm run stress` for the six-rider CPU replay or `npm run stress:browser` to generate the local Full 3D test page.

Run `node scripts/benchmark.js --uploads` for estimated dynamic buffer bytes per frame compared with updating the full allocated buffers. Run `npm run benchmark` separately for CPU timings. Neither measures displayed frame rate. Check the in-game frame counter on the target desktop GPU.

See [browser benchmarks, graphics profiling and replay design](Performance-and-Replay.md).

Read the [development interviews, gameplay research, UI decisions and current balance results](Gameplay-and-UI.md).

The [release checklist](Release-2027.md) separates repeatable checks from playtesting on hardware.

Run `npm run check` with Node 22.13 or newer. No npm install or compilation is needed. The checks validate syntax and exercise the simulation, gear, course layouts, HTTP server and room protocol. Run `npm run balance` to compare all five courses. See the [earlier review and UX study](Design-Study.md). See also the [original research and production plan](Driftline-Design.md).

| Path | Responsibility |
| --- | --- |
| `src/courses.js` | Shared mountain terrain, conditions, lighting, routes, shortcuts and gaps |
| `src/atlas.js`, `src/atlas.css` | Portrait descent guides and destination previews |
| `src/showcase.js` | Rider action previews and 3D board turntable |
| `src/interface.css` | Run display and menu layout |
| `src/cup.js` | Three championship schedules, rival targets, round results, standings and saved season validation |
| `src/ride.js` | Deterministic course, movement, tricks, rivals and scoring at 120 steps per simulation second |
| `rooms.mjs`, `server.mjs` and `src/online.js` | Private race protocol, standalone host and client synchronization |
| `src/roster.js` | Rider profiles, handling, gear bonuses and unlocks |
| `src/print.js` | Shared procedural artwork for the banners, gates, bibs and snowboard faces |
| `src/locker.js` and `src/booth.js` | Rider previews, gear unlocks and reactive voice calls |
| `src/pad.js` and `src/run.js` | Controller mapping, vibration, interpolated poses, medals and mountain goals |
| `src/festival.js` and `src/rhythm.js` | Shared scenery, moving landmarks and articulated rider poses |
| `src/ghost.js` | Personal best capture and interpolated playback at 12 samples per second |
| `src/alpine.js` and `src/crew.js` | WebGL 2 terrain, procedural props, light and animated riders |
| `src/world.js` and `src/rider.js` | Classic Canvas 2D graphics when WebGL 2 is unavailable or performance is low |
| `src/slopeside.js` and `src/soundscape.js` | Surface samples, signature cues, track rotation and mixing |
| `src/game.js` and `src/game.css` | Input, menus, audio, preferences, records and run feedback |
| `test/ride.test.js` and `scripts/balance.js` | Gameplay checks and repeatable comparisons |

**Auto** starts with 3D where available and reduces resolution under sustained load. It switches to Classic after further very slow frames. **Prefer 3D** keeps adaptive 3D. **3D · Full quality** requests hardware antialiasing and renders up to 8.29 million pixels (3840 × 2160 at 16∶9) without adaptive downscaling. Auto and Prefer 3D cap at 1.58 million pixels to protect frame time. Classic also handles missing or lost WebGL contexts. The artwork is stylized and the course guides forward movement.

Enable **Settings → Show frame rate** for live FPS, the active renderer and its drawing-buffer size. Pause offline or open **Run details** after a solo run for average FPS, the number of intervals over 25 ms and the 95th-percentile frame interval since the start of the timed run. Practice results show the same measurements. Game update and Scene + HUD report 95th percentile main-thread time for the simulation, sound and input, then the scene and interface. They include synchronous graphics waits. The display interval also captures scheduling and rendering delays. Carving and Super landing show p95 display intervals and sample counts for grounded turns and the first 720 ms of the super celebration. The histogram records 0.5 ms increments up to 2,000 ms. At 60 FPS, a frame has roughly 16.7 ms.

Run `npm run benchmark` to time two simulation steps and one scene update per sample across all seven courses. This measures CPU work with a stand-in renderer. It excludes the GPU, browser UI, audio and display. Measure actual frame delivery in a browser on each target device.

See the [course rendering notes](Course-Rendering.md) for browser checks, frame captures, open-source references and device test plans.
