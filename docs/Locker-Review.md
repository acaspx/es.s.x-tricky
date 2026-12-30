# SkyShredX 0.16.0 · Locker and desktop rendering review

This report describes the original 0.16.0 Locker. See the [rider guide](Rider-Guide.md) for the current board and jacket bonuses.

**Private playtest verdict** — The career and rendering checks passed. Frame delivery on a desktop GPU is still an open release issue. The remote browser missed the 60 Hz target by a wide margin, including during a minimal WebGL control.

## What changed for players

A wider live run replaces the rating rows on the home card. The horizontal gear strip keeps the board, controls and sound together. The Locker puts the six portraits above Jackets, Boards and Moves. A selected item shows its unlock requirement or an Equip action. A locked rider can be inspected without replacing the selected rider. Selecting another available rider changes the active rider. Only Equip saves a gear change.

The Peak Cup jacket and mastery board each add a point to the original lowest rating when worn. Lime diamonds identify bonus points. Online races, practice and challenges use the standard physics profile. Career unlocks use the existing saved titles and records. A duplicate title, a short Cup or a discarded final does not advance Riff's three-rider target.

| Rider | Emblem | Peak jacket | Mastery board | With both equipped |
| --- | --- | --- | --- | --- |
| Nova | Three stars | Supernova | Daybreak | Boost 6 → 8 |
| Jett | Lightning | Afterburn | Overdrive | Air 5 → 7 |
| Mika | Cat | Wildcat | Bamboo | Boost 5 → 7 |
| Rook | Mountain shield | Titan | Obsidian | Turn 5 → 7 |
| Vesper | Ringed planet | Nocturne | Zenith | Air 6 → 8 |
| Riff | Broken heart | Encore | Heartbreak | Boost 5 → 7 |

## Visual and functional checks

- Checked 1252 × 854, 931 × 854 and 1366 × 768 home layouts in Chrome. Previewed locked and unlocked gear, equipped and restored a board, checked the locked mastery bonus and rotated Riff in the jacket view. Corrected an arrow-key jump from a tab to the portrait above it and retested the tab sequence.
- The [render tests](../test/render.test.js) project the rider geometry at 340 × 440 and 800 × 440 for both moves on every rider, including the approach and the catch. They check the pause and reduced-motion paths, prize-kit joint transforms, printed surfaces and release of the locker batches. They do not detect every possible hand or clothing intersection.
- [Progression tests](../test/encore.test.js) exercise saved Cup rounds, migrated records, repeat titles, blocked equipment, each rider's actual movement with zero, one and two bonuses, and both new mastery routes. Additional room tests cover the six distinct identities. The complete check passed 159 tests on Node 24.24.0.
- The locker uses the same instancing path as racing. The most detailed prize outfits contain 120–157 parts each and submit at most six visible rider meshes per outfit. The selected tab alone receives animation updates. Small shop canvases avoid rendering every jacket or board in WebGL. The full-size deck cache holds at most ten pairs of prints plus six shared bibs. Neither the race resolution nor the nearby rider geometry was reduced.

## CPU replay

Run `node scripts/benchmark.js --stress --prizes` three times. Each pass samples all four mountains 324 times each, with two 120 Hz ticks per sample. All six riders wear their championship and mastery rewards and perform their alternate signatures. The replay checks simultaneous tricks and clean linked landings. The matrix driver times simulation and scene preparation only. It excludes graphics submission, rasterization, audio, the DOM, compositing and display.

| Course | Stress p99 range across three runs | Stress samples over 16.67 ms | Whole race p99 | Whole race over budget |
| --- | ---: | ---: | ---: | ---: |
| Kestrel Ridge | 3.83–7.48 ms | 1 / 972 | 1.94 ms | 0 / 4,655 |
| Ember Canyon | 3.10–6.30 ms | 1 / 972 | 1.94 ms | 1 / 4,978 |
| Prism Heights | 4.29–6.81 ms | 1 / 972 | 1.16 ms | 1 / 4,956 |
| Whiteout Pass | 4.05–4.88 ms | 0 / 972 | 1.90 ms | 2 / 4,957 |

Three of 3,888 stress samples exceeded budget. The worst took 55.63 ms on Prism at 903 m. The Kestrel spike at 818 m occurred during a signature. A separate full race on each course with five AI rivals recorded four of 19,546 over budget, including two consecutive samples around 687 m on Whiteout. The scene path accounted for most of the time in those samples. The timings alone do not establish the cause.

Adding `--uploads` in a separate stress run reported 85.9–108.4 KiB of dynamic updates per frame. The live ranges requested 42.8–48.9% fewer bytes than full allocated buffers. This comparison describes buffer requests, not a measured GPU speedup.

## Full 3D browser pass

Chrome reported ANGLE, GeForce RTX 3060 and MSAA enabled. The remote environment may virtualize graphics. The browser harness ran the six different riders with a mix of prize gear and alternates. Each course rendered 36 sampled poses at 1920 × 1080, advancing 18 physics ticks per sample for broad visual coverage. All 144 intervals exceeded 25 ms. All 24 combinations of rider and mountain completed the linked signature, tweak and cork. This is a sparse stress check, unsuitable for estimating normal two-tick gameplay FPS.

| Course | Median interval | JS p95 | Mean calls | Mean triangles |
| --- | ---: | ---: | ---: | ---: |
| Kestrel Ridge | 1,033.1 ms | 27.4 ms | 35 | 127,031 |
| Ember Canyon | 1,033.1 ms | 74.8 ms | 35 | 113,837 |
| Prism Heights | 1,033.2 ms | 32.2 ms | 36 | 113,638 |
| Whiteout Pass | 1,033.1 ms | 11.5 ms | 33 | 108,415 |

A separate temporary control page measured 30 intervals after five warmups per case. The idle median was 16.7 ms. A plain WebGL2 canvas clearing a background and a scissored rectangle, without the game, measured 233.2 ms median at 1080p and 16.7 ms at 360p. Both clear-only runs had a 1,049.8 ms p95 with just 0.1 ms of JS at p95. This reproduces stalls outside the game. It does not isolate the graphics driver, compositor or remote host, or rule out additional costs in the game.

**Release check remaining.** Run `npm run stress:browser` in a local checkout. Open the generated file directly as `desktop-stress.html?width=1920&ticks=2&runs=3&gear=prizes` on the target desktop at 60 Hz. Record frame intervals, signature p95, visible hitches, GPU time and the longest tasks. Repeat with real races including the first launch and a retry. Investigate consecutive intervals above 25 ms and verify that gear changes do not grow the active context count. Keep Full detail as the comparison setting. The benchmark page is excluded from the hosted build.
