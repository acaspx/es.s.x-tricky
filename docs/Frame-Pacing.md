# SkyShredX 0.27.1 · Frame pacing

**Target** — A 60 Hz display has 16.67 ms per refresh. Full 3D frame delivery remains unverified on the final build. The renderer keeps its original resolution policy, antialiasing, terrain density, shadows, snow and landing effects. Auto still adapts on slower hardware. Choose Full for comparisons.

## Where work moved

- The course renderer sends four joint frames per rider to the vertex shader. The colour and depth passes use the same bend, fabric creases and shading normals. The menu keeps the CPU version. Tests compare the two calculations on all eight riders.
- Instanced weather, indexed trails and smaller shadow updates reduce dynamic geometry traffic. Track sections share edges while the board is in contact. A jump breaks the trail.
- The renderer prepares course props, material variants and textures before riding. This front-loads some work and texture memory at course entry. Frozen terrain keeps its world matrices. The terrain builder writes to typed buffers directly.
- Race interpolation and rider animation reuse pose storage. Continuous sound filters avoid rescheduling an unchanged target.
- The terrain rewrite produced matching buffer fingerprints for snow attributes, triangle indices and active receiver indices at nine positions on each course. This checks geometry, not final pixels.

## Six-rider stress test

Each course supplied 324 timed samples with two 120 Hz physics ticks per scene. All six riders completed a super, tweak and cork. The lead rider makes hard edge changes before and after the jump. Both builds used the same replay and prize gear. The comparison uses the 0.27.0 runtime at `683e3c3` and the new test harness.

The median of the seven course medians went from **1.068 to 0.830 ms**. The median of course p95s went from **1.866 to 1.422 ms**. Both runs had two over-budget samples out of 2,268. The two new-build outliers occurred during signatures at Kestrel Ridge (19.181 ms) and Saffron Rift (25.218 ms). The measured carving and landing subsets peaked at 4.330 and 4.330 ms respectively.

| Course | Previous p95 (ms) | New p95 (ms) | Carving p95 (ms) | Landing p95 (ms) | Previous KiB/frame | New KiB/frame |
|---|---:|---:|---:|---:|---:|---:|
| Kestrel Ridge | 3.868 | 3.462 | 3.084 | 1.633 | 205.9 | 73.9 |
| Ember Canyon | 1.873 | 2.192 | 1.494 | 1.470 | 205.2 | 73.0 |
| Prism Heights | 2.061 | 1.422 | 1.128 | 0.920 | 203.9 | 74.0 |
| Whiteout Pass | 1.776 | 1.198 | 1.306 | 1.306 | 226.4 | 77.7 |
| Talgar Lights | 1.866 | 1.367 | 2.535 | 2.535 | 209.1 | 76.1 |
| Everest Icefall | 1.720 | 1.349 | 1.430 | 1.430 | 219.9 | 77.8 |
| Saffron Rift | 1.431 | 1.448 | 1.784 | 0.938 | 209.6 | 76.1 |

The mean dynamic geometry request fell from 211.4 to 75.5 KiB/frame (64.3% less). The separate upload pass counts changed geometry and instance attribute ranges after first use. It excludes textures, driver behaviour and uniform uploads, including the new 256-byte joint array per suit per pass. It cannot be used to infer an equivalent change in FPS.

## Whole descents

One solo race against five rivals on each mountain, with the same inputs and 77,748 samples per build in total. The default benchmark recorded 11 samples over budget before the changes and 20 after. The median of the course p99s improved from 2.042 to 1.790 ms, with Saffron Rift the only course whose p99 increased. Outliers varied between runs. The tests include elapsed time when the process was descheduled. One run per build cannot establish long-tail stability.

| Course | Samples | Previous p99 (ms) | New p99 (ms) | Previous >16.67 ms | New >16.67 ms | New max (ms) |
|---|---:|---:|---:|---:|---:|---:|
| Kestrel Ridge | 10,773 | 1.967 | 1.365 | 0 | 3 | 44.087 |
| Ember Canyon | 10,755 | 2.042 | 1.658 | 1 | 1 | 26.286 |
| Prism Heights | 11,548 | 2.149 | 1.926 | 2 | 5 | 62.504 |
| Whiteout Pass | 11,204 | 1.930 | 1.555 | 4 | 5 | 59.248 |
| Talgar Lights | 10,772 | 2.109 | 2.006 | 3 | 1 | 26.671 |
| Everest Icefall | 10,951 | 2.353 | 1.790 | 1 | 2 | 20.458 |
| Saffron Rift | 11,745 | 1.545 | 2.104 | 0 | 3 | 31.777 |

## Cross-checking spikes

The historical test isolates the renderer in a separate JavaScript context from Three.js. A second comparison used the new `--shared` option. It loads the renderer in the same context as Three.js, like the game. This avoids the extra cost of calls across contexts. In this test the median of the seven course medians changed from 0.341 to 0.212 ms. There were 26 over-budget samples in the previous build and 16 in the new one, with maximum elapsed times of 55.575 and 42.991 ms. The new shared-context six-rider replay peaked at 4.245 ms for carving and 4.245 ms for the landing celebration.

| Course | Shared previous p99 (ms) | Shared new p99 (ms) | Previous >16.67 ms | New >16.67 ms |
|---|---:|---:|---:|---:|
| Kestrel Ridge | 1.446 | 1.405 | 1 | 1 |
| Ember Canyon | 1.510 | 0.754 | 1 | 1 |
| Prism Heights | 1.441 | 0.575 | 2 | 1 |
| Whiteout Pass | 1.404 | 1.529 | 11 | 6 |
| Talgar Lights | 1.543 | 1.154 | 6 | 5 |
| Everest Icefall | 1.579 | 1.694 | 4 | 2 |
| Saffron Rift | 1.489 | 0.708 | 1 | 0 |

An extra run in the default context with `--thread` had 19 long elapsed samples and 17 samples above 16.67 ms of thread CPU. Thread time here advances in coarse steps of roughly 4 ms. Some large spikes involved active work. They cannot all be explained by waiting on the scheduler. These numbers vary with test setup and machine load. Keep the default and shared comparisons separate.

## What reached the screen

The tables time simulation, presentation and Three.js matrix work in Node with a stand-in driver. They exclude actual WebGL, audio, HUD, compositing, display and course creation. A mid-development remote Chrome test completed all seven courses with all six riders, Full 3D at 1280×720, the HUD and muted audio. It measured only **1.0–1.3 FPS**. The test stepped 18 physics ticks per rendered pose for 36 poses per course. It verified move completion but missed the frame budget badly. The remote browser blocked the follow-up run. GPU time and final hardware frame pacing remain open.

## Reproduce

Run the same commands against both runtimes with the new scripts. Keep browser tests and instrumented upload counts separate from elapsed CPU tests.

```sh
npm run check
node scripts/benchmark.js --full
node scripts/benchmark.js --full --shared
node scripts/benchmark.js --full --thread
node scripts/benchmark.js --shared --carve --prizes --grid
node scripts/benchmark.js --carve --prizes --grid
node scripts/benchmark.js --carve --prizes --grid --uploads
npm run stress:browser
npm start
```

On the local server open `/desktop-stress.html?width=1920&ticks=2&gear=prizes&runs=3&diagnose=1` in a focused tab. Keep the same refresh rate, graphics hardware and power settings. Record the GPU timer where supported, p95 and p99 frame intervals and consecutive frames above 25 ms. Include the first pass to catch first-use stalls. The test page is local only.

In game, enable **Settings → Show frame rate**, select Full, then pause offline or open **Run details**. Check the carving and super landing sample counts, p95 display intervals and frames over 25 ms. Compare Game update and Scene + HUD with display intervals to separate CPU pressure from rendering and scheduling issues. Check a complete race with sound on, especially the first super and the return of shadows on touchdown.
