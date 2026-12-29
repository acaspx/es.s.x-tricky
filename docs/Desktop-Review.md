# SkyShredX v0.12.0 desktop release review

**Decision — continue private playtesting. Hold a public 60 FPS claim.** The six-rider trick sequence works on all four courses. The rendering workload fell, but the only measured full-quality browser run missed its deadline on every sampled frame. The CPU benchmark does not measure the whole game.

## Release risks in priority order

### 1. Frame delivery under load · blocker for a 60 FPS claim

The [race loop](../src/game.js) advances local play by at most 180 ms per callback. A single 500 ms hitch drops 320 ms of local simulation time. On a sustained slow machine it feels like slow motion. Online play follows a separate clock and can attempt up to one second of catch-up physics in a callback. Both mechanisms protect against a runaway backlog, but the offline time trial and the room race can feel quite different on the same machine.

The remote browser measured an idle median callback interval of 16.7 ms and p95 of 66.7 ms. With the full scene it frequently delivered callbacks about 1,016 ms apart. The same symptom appeared in a normal Kestrel race outside the scripted harness. This environment cannot establish whether driver synchronization, rasterization or browser scheduling accounts for that delay. The repeated cadence warrants a graphics trace on known hardware. Do not change jump timing to compensate.

**Proposed exit test.** Name a minimum desktop and a recommended desktop. On both, capture three full races per mountain after a cold start, then three warm runs with six riders, 1080p Full, effects and music enabled. Test 60 Hz and a higher refresh rate. Log the actual render size, frame distribution, stalls over 25 ms, GPU time and input-to-display delay. At 60 Hz target p95 at or below 16.8 ms including timestamp rounding, under 1% above 25 ms and no repeatable 50 ms spike on takeoff, board release or landing. Report cold starts and slower machines separately.

### 2. The quickest route to top rewards can bypass mastery · high

[The balance harness](../scripts/balance.js) uses Nova and deterministic inputs. An assisted tap at each automatic takeoff needs no steering, signature, hand switch or route choice.

| Mountain | Race place with taps | Trick Run with taps | With timed switch | Highest Cup opponent |
| --- | ---: | ---: | ---: | ---: |
| Kestrel Ridge | 3rd | 60,740 | 67,930 | 23,000 |
| Ember Canyon | 3rd | 20,370 | 23,800 | 24,900 |
| Prism Heights | 1st | 63,340 | 70,800 | 32,200 |
| Whiteout Pass | 2nd | 23,710 | 26,670 | 34,700 |

The [Platinum threshold](../src/run.js) is 45,000 everywhere. Tapping clears it on Kestrel and Prism, while even the switch script misses the strongest [Cup opponent](../src/cup.js) on Ember and Whiteout. On Prism the separate steering, flip, spin and boost script scored 56,820 and finished third. The scripts use different assists and lines. They identify a balance risk, and do not establish a causal penalty for skill.

**Next playtest.** Compare the same route and assist scheme with and without a clean late switch, then repeat with the optional high line. Observe whether new players can explain why a score changed and whether experienced players voluntarily seek the riskier route. Trial per-course Platinum targets or an additional mastery award for a clean route plus signature. Keep controls, existing Gold rewards, earned items and replay rules stable until those comparisons are in.

### 3. Smooth-looking opponents are not proof of a fair room race · high

[Room updates](../src/online.js) wait for a reply, then wait another 145 ms during a race. At 100 ms round-trip time a new sample arrives roughly every 245 ms. Prediction advances position for at most 400 ms. A freshly missing rider can appear to hesitate, then jump ahead. The [room relay](../rooms.mjs) records finish times from client simulation. Keep this mode for private play. Do not use these results for a public ranked ladder.

The [six-seat tests](../test/rooms.test.mjs) now run to the finish on every course. All seats agreed despite staggered 200–450 ms updates. These tests use a controlled server clock and a local database. They do not include six browser compositors, internet jitter or six people making contact decisions.

**Exit test.** Run six independent clients with a normal connection, added delay, dropped updates and a mid-jump disconnect. Compare nameplates, draft activation, touchdown poses and final order from each seat. Replay one rider leaving at the finish while the others are still racing.

### 4. Progress and recovery · medium

A failed browser write used to look successful. The game now warns when the career is memory-only or a race ghost cannot be saved. It rejects malformed profile containers before merging them and protects unreadable saves from automatic replacement. Existing storage keys and invitations remain unchanged. Progress still belongs to one browser origin. Two tabs writing separate career snapshots can overwrite each other. Test two tabs, quota exhaustion and clearing site data before promising durable cross-device progression.

## Changes and regression coverage

- [Rendering](../src/alpine.js) now filters snow tiles against the camera and directional light. It shares the original surface vertices and copies only relevant triangle indices. The empty-receiver test uses an intentionally exaggerated height. The ordinary Whiteout flight still had potential receiving geometry at its apex.
- [Rider batching](../src/crew.js) keeps the local rider at full mesh density. Small spherical details on remote riders can share a lighter mesh only below the projected size limit in both the view and the shadow map. No change to Full resolution, antialiasing, particles, lighting, board prints or trick timing. Inspect moving silhouettes and shadow transitions on physical displays.
- [Room interpolation](../src/online.js) indexes remote riders on snapshot arrival instead of rebuilding and searching the roster every display frame. A stale peer no longer requires a fresh array every frame. [Tests](../test/depth.test.js) also cover a departure and recovery from a stale snapshot.
- [Landing feedback](../src/ride.js) preserves the 3.2 s Apex boost alongside the lane reward. Previously the lane message replaced the boost on all four gorge landings. The boost itself was awarded correctly.
- [Signature previews](../src/showcase.js) use the in-game articulated rider, actual equipped or inspected kit and a training jump recorded at 120 Hz. A moving perspective camera overlays a panoramic backdrop. Classic rendering remains available. [Framing tests](../test/render.test.js) project the five riders and boards through both card shapes, including Vesper’s extended throw. The home film only draws in the menu.
- [Frame statistics](../src/run.js) separate big-air and signature intervals. Enable **Show frame rate** and pause an offline run to see the sample sizes. The histogram uses 0.5 ms bins and caps intervals at 2 seconds.

## Measurements

### Browser stress comparison

Baseline was v0.11.0 at `fd8a920`. The second run used the optimized rendering path before final menu and diagnostics edits. Both used the same cloud browser, 1920 × 1080 drawing buffer, Full, MSAA, real HUD and six simulated riders with printed boards. Each course had eight warm-up frames and 72 samples spaced nine physics ticks apart. The replay advances through 5.4 simulation seconds regardless of the actual display cadence. It exercises an expensive sequence without introducing a network or audio dependency.

| Course | Mean triangles before → after | Draws before → after | FPS before → after | Updated p95 frame | Updated p95 signature | Updated p95 JS submission |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Kestrel Ridge | 121,010 → 114,642 | 33 → 34 | 1.2 → 1.0 | 1,016.5 ms | 1,016.5 ms | 14.6 ms |
| Ember Canyon | 112,839 → 106,481 | 33 → 34 | 0.9 → 1.0 | 1,016.6 ms | 1,016.5 ms | 21.3 ms |
| Prism Heights | 112,809 → 106,321 | 34 → 35 | 1.0 → 1.1 | 1,016.5 ms | 1,016.5 ms | 18.8 ms |
| Whiteout Pass | 106,793 → 100,855 | 32 → 33 | 1.1 → 1.0 | 1,016.5 ms | 1,016.5 ms | 15.7 ms |

Three.js main-pass counts exclude shadow work. The extra draw is the small-detail batch. The reduction in submitted triangles is 5.3–5.8%. All 288 updated intervals exceeded 25 ms. There is no demonstrated end-to-end FPS win. JS submission includes nine simulation steps, HUD work and any blocking inside the graphics calls. A physical device trace is required to isolate GPU execution.

### Final CPU pass

Node 24.24.0, two physics ticks per scene update, matrix driver, no GPU, compositor, audio or DOM. Full races used one player plus five AI opponents. The gorge replay uses six fully articulated player rigs, all five characters and a second Nova. Each of the 24 rider runs landed a signature, lane, tweak and cork without a bail. All six signatures overlapped for at least 170 physics ticks on each course.

| Mountain | Full race samples | Race p95 | Race over 16.67 ms | Flight p95, 324 samples | Player peak height |
| --- | ---: | ---: | ---: | ---: | ---: |
| Kestrel Ridge | 3,283 | 0.844 ms | 0 | 2.082 ms | 28.7 m |
| Ember Canyon | 3,607 | 0.716 ms | 1 | 1.104 ms | 29.5 m |
| Prism Heights | 3,483 | 0.701 ms | 2 | 1.186 ms | 29.5 m |
| Whiteout Pass | 3,479 | 1.108 ms | 2 | 1.975 ms | 31.2 m |

Five of 13,852 full-race CPU samples exceeded budget. None of the 1,296 flight CPU samples did. Repeated alternating builds produced overlapping CPU timings, with higher tails on some optimized flights. These are workload checks, not desktop FPS estimates.

## Repeat the checks

Run `npm run check`, `npm run balance`, `npm run benchmark` and `npm run stress`. Run `npm run stress:browser` to generate the ignored local files next to the game, then open `desktop-stress.html` directly in a desktop browser with WebGL 2 enabled. The regular room server intentionally serves only the game and assets. Regenerate the test files after code changes.

Default sampling uses two ticks per frame. Use `?width=1920&ticks=2&runs=3&gear=prizes` for repeated prize-board runs or `?width=1920&ticks=9` for the shorter comparison above. Keep the tab visible. A hidden tab, lost context, wrong buffer size, missing trick or graphics error invalidates the run. A completed replay checks behavior. Compare the actual frame intervals independently.
