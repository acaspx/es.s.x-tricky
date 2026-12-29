# SkyShredX 0.28.0 · Motion and performance review

## What to try

1. Select Cosmo and compare Vinyl Spin, Disco Dip and Prism Funk in Locker → Moves. Vinyl Spin releases the board. Disco Dip plants the feet and alternates hip and arm accents. Prism Funk plants both palms while the wave rolls into the heels. Check his return to riding stance at the end of the preview.
2. Use Practice Super to learn the timing. In a race, fill both meters and start Special early on a pink ramp. Watch for Cosmo’s rainbow trail at full charge. A clean landing gives the rider the first word. A later wipeout cancels a pending radio response.
3. On a regular jump hold V, LT or Arch for at least a third of a second. Try a short tap and a late manual flip. Only the fully extended, landed hold should earn the 360 base points. A chain or bonus ring can change the final score.

## Review findings

| Risk | Change and check |
| --- | --- |
| Wrist, elbow and knee motion during the worm | The solver moves the bend hints outward, keeps clearance at the deck and applies the same wave to both render paths. Tests sample palm height and ankle travel. |
| Board and boots drift during a release | Both ankles follow the same rotated binding offset through Arch. The hold eases out ahead of touchdown. Checked for eight riders. |
| Clipped preview frames and expensive hair details | Changed the camera for wide sweeps. Checked 24 moves at two aspect ratios and 107–150 parts in at most eight batches for the tested prize outfits. Cosmo’s soft bands use an existing batch. |
| Repeating or competing audio | Chime on reaching full charge. Delay Cosmo’s big-move responses to leave space for the rider. Tests check call order, cooldown and captions. |
| Incorrect replays after adding a control | The new input uses bit 128 with version 15. Runs without Arch keep version 14. The replay test checks time, score, grip and rejection of that bit in a v14 link. |
| Reduced motion | Disable the charge bloom and long trails. Leave meter and score feedback available. |

## Repeatable CPU test

Run from the project root with Node 24.

```sh
npm run check
node scripts/benchmark.js --shared --carve --prizes --grid --thread
node scripts/benchmark.js --shared --carve --prizes --grid --thread --cosmo
```

The six-person exercise covers 324 samples on each of seven courses per pass. Each sample includes two physics ticks and one scene update. It targets a specific lip and its landing. The matrix driver excludes the display, graphics driver, GPU, audio and HUD. The elapsed sample includes time when the operating system pauses the process.

| Pass | Lead | Samples above 16.67 ms out of 2,268 | Longest sample (ms) |
| --- | --- | ---: | ---: |
| Initial, uploads active | Nova | 4 | 77.13 |
| Repeat 1 | Nova | 4 | 23.04 |
| Repeat 2 | Nova | 3 | 58.24 |
| Thread timing | Nova | 1 | 34.54 |
| Thread timing, repeat 1 | Cosmo | 4 | 27.70 |
| Thread timing, repeat 2 | Cosmo | 2 | 55.37 |
| Garbage collection tracing enabled | Cosmo | 2 | 19.24 |

The two untraced Cosmo runs used a temporary leader override, now available via --cosmo. The traced pass used that flag. Switching the lead matters because the game reserves the most detailed rig for the player. The longest repeat with Nova included a 58.24 ms Ember landing. A separate traced run recorded a 19.24 ms Talgar landing. The slow frames varied in location and phase. These observations do not establish a single cause or a sustained 60 FPS. Use Show frame rate on target hardware and compare the same course, graphics mode and display size before changing effect density.

## Design references

- [SSX Tricky move guide](https://gamefaqs.gamespot.com/ps2/469884-ssx-tricky/faqs/14818) and [SSX 3 manual](https://db.hfsplay.fr/files/2019/09/04/SSX_3_SFCIfyj.pdf#page=7) informed the separation of rider-specific actions from held grabs and landing timing.
- [GDC procedural pose animation](https://www.gdcvault.com/play/1023279/IK-Rig-Procedural-Pose) informed the shared joint targets and per-rider pose accents.
- [Velan Studios audio breakdown](https://knockoutcity.com/updates/the-thwack-heard-round-the-world) informed the separate impact, reward and reaction layers.
- [MDN WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) informed the draw-call and shared-buffer review.
