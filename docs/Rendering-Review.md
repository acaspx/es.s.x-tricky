# SkyShredX 0.17.0 · Rider, course and rendering review

**Release decision — suitable for private playtesting. Hold the desktop 60 FPS claim.** The new rig and contact checks pass. The biggest risk is still frame delivery under load, especially when all six players perform signature moves. The cloud browser missed every measured frame. An isolated CPU run hides much of that cost.

## What changed for the player

- The previous upper and lower limbs were separate solids. Their end caps and changing radii showed at elbows and knees. Each detailed rider now bends a continuous sleeve and trouser leg around solved joints. Cuffs, gloves, boots and the torso are still separate pieces. The two-bone solver uses shoulder and hip anchors, a preferred bend direction and hand and foot targets. Free-board signatures intentionally release and then recover the board.
- Nova has braids, a fitted shell and a star motif. Jett has longer legs and a lower speed stance. Mika has the shortest build and a deeper edge lean. Rook has broader shoulders, a beard and the widest stance. Vesper has a long silhouette and pale hair. Riff has an asymmetric fringe, headphones and stud detailing. These proportions affect the pose. They give no extra collision reach or score.
- Seven original shapes span rounded twins, blunt tips, directional taper, surf-inspired timber, a race cut, a softer oval and a faceted twin. Six rider treatments per shape give 42 kits. The Locker, thumbnail, Classic and WebGL paths share the outline. Both faces are visible without bindings. Selecting a shape still uses the existing gear and unlock rules.
- Wind sits under the weather as a glyph and speed. The accessible label retains km/h. The signature selector leaves rotation counts to the actual run. The preview now steers away from the first padded tree on the landing so the chase camera can keep the board in shot.

## Engineering and QA findings

| Priority | Evidence | Disposition |
| --- | --- | --- |
| High · rail contact | A curve by Ember Canyon's shelf at 1,114 m could place the displayed rail almost 5 m away from the constrained rider. | Limit the outer bend to the playable corridor. Exercise 51 rails and 8,475 settled contacts with the actual simulation. |
| High · takeoff | Coarse strips cut up to 32 cm below the expected height over the first gorge. | Both renderers and the WebGL paint use the same shoulder breakpoints. Carry bank briefly off the lip and ease rail alignment in and out. Check 73 lips. |
| High · mesh folds | The first revision produced 222 reversed faces in a 726-pose probe, mostly on Rook in deep flexion. | Adjust inseam radii and verify all 744 sampled poses across both signatures, turns and tucks. Check finite normals, triangle area and winding, closed edges, and foot contact. Test all seven closed decks across 42 kits with UV seams welded for the topology check. |
| Medium · composition | Three taller silhouettes crossed the Locker camera's top edge during rotation. | Frame to build. 750 sampled camera views pass. The home test also projects 12 signatures in narrow and wide cards. The runout check requires more than 2.5 m lateral clearance within 5 m of a tree. |
| Medium · ownership | Replacing gear and discarding course scenes have different lifetimes. Shared snow surfaces could receive repeated disposal events. | Release per-outfit surfaces and prints on replacement. Free the geometry cache when the factory retires. Dispose shared course resources once and check event counts on all four courses. |

The WebGL path builds nearby scenery in strips and reuses instance buffers. The detailed suit adds one deforming mesh per visible high-detail rider, with four capped sweeps, 800 vertices and 1,584 triangles. The ordinary race start groups 377 rigid parts into eight visible instanced meshes. The Locker groups 104–134 parts into up to seven batches. These counts exclude the separate deforming mesh and scenery. AI, ghosts and the Classic fallback retain lighter geometry or strokes. They do not have identical joint detail. The wireframe checks detect local folds and holes, but cannot rule out every glove, torso or fabric intersection.

### Memory and frame cost

A WebGL gear cycle built six riders 28 times. After all seven shapes had appeared, Three.js counters settled at 17 geometries, 12 textures and three programs, returning to 11 shared geometries and zero textures between sets. No GL errors were observed. These counts exclude retained JavaScript objects and actual driver allocations. The backing canvases for ten pairs of 1,024 × 192 deck faces can hold 15 MiB of raw pixels, plus 1.5 MiB for six 256 × 256 prints, before mipmaps or driver copies.

Static cross sections and curve weights are prepared when an outfit changes. The garment sweep's share of sampled V8 self time fell from 845/5,929 to 89/4,499 in two profiles. Each detailed suit still requests 14.06 KiB of position and packed-normal updates per frame. Across six riders the full scene requested 163.5–186.0 KiB per frame, 31–34% below uploading every allocated slot. This exceeds the [0.16 measurement](Locker-Review.md) of 85.9–108.4 KiB. Profile a GPU-deformed version only if a desktop capture confirms vertex transfers or CPU deformation dominate.

### CPU measurements

Node 24.24.0, two 120 Hz ticks plus one scene update. Three passes of six prize-equipped riders doing alternate signatures, then a separate full race per course with five AI. The test driver excludes rasterization, the display, DOM and audio.

| Course | Stress p99 range, ms | Over 16.67 ms | Race p99, ms | Over 16.67 ms |
| --- | ---: | ---: | ---: | ---: |
| Kestrel Ridge | 6.79–7.70 | 1/972 | 3.46 | 5/4,655 |
| Ember Canyon | 3.90–9.21 | 2/972 | 3.82 | 4/4,978 |
| Prism Heights | 5.19–6.52 | 0/972 | 3.10 | 4/4,956 |
| Whiteout Pass | 4.14–4.87 | 0/972 | 3.44 | 6/4,957 |

Three of 3,888 stress samples missed budget, down from seven in the initial clothing implementation and level with 0.16. Whole races missed 19 of 19,546, up from four in 0.16. Treat this as a regression risk. The worst race sample took 47.90 ms on Ember at 591 m. Four consecutive misses occurred near 2,257 m on Prism. Repeat with GC and browser traces before assigning a cause.

### Browser measurements

Remote Chrome reported ANGLE, GeForce RTX 3060, Full 3D, 1,920 × 1,080, MSAA. This environment may virtualize or throttle graphics. The abbreviated diagnostic run rendered 36 frames per course at 18 ticks per sample. Idle animation-frame p95 was 16.8 ms. All six riders linked signature, tweak and cork on each course. All 144 loaded intervals exceeded 25 ms. The previous environment's clear-only control also stalled. GPU commands themselves were slow here, so compositor pacing alone cannot explain the result.

| Course | Observed FPS | Frame p95, ms | GPU p95, ms | Mean calls | Mean triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Kestrel Ridge | 1.7 | 616.50 | 298.21 | 42 | 131,598 |
| Ember Canyon | 1.7 | 616.60 | 417.83 | 42 | 118,429 |
| Prism Heights | 1.7 | 616.60 | 388.67 | 43 | 118,404 |
| Whiteout Pass | 1.2 | 1,216.40 | 430.90 | 41 | 113,046 |

A separate run with timers off gave 1.1–1.7 FPS. Neither result predicts a physical desktop. GPU timestamps and frame intervals overlap and should never be added. The benchmark reads results asynchronously and rejects disjoint timing data. The production game never starts queries.

## Producer priorities and repeatable checks

1. **Frame pacing is the first release gate.** Run `npm run stress:browser`, serve the repository locally, and open `desktop-stress.html?width=1920&ticks=2&runs=3` in a foreground tab on an integrated and a discrete desktop GPU. Repeat with `&diagnose=1`. Record OS, display refresh, browser, GPU, p95/p99 and consecutive intervals above 25 ms. Capture a real race with HUD and audio too. Isolate shadows, MSAA, transparent effects and dynamic uploads individually in diagnostic builds before changing production quality. Do not trade away player silhouettes or landing visibility to improve a benchmark.
2. **Prove stability over time.** Run a 30-minute course and locker rotation with replays, online joins, context recovery and repeated retries. Compare post-GC heap snapshots and GPU counters. The short gear loop only checks resource accumulation in the rider path.
3. **Test legibility and fairness with people.** In `npm run balance`, a center-line signature and cork scored 47,050–73,930 against 4,480–9,710 for holding grab, yet placed fourth or fifth in a race. Skilled tricks pay off in score. Test whether new players can read the gap, choose a faster line and understand the speed reward without prompting. Compare controller reversals, under-rotation recovery and landing timing with experienced riders. Scripted input cannot establish fun or parity with a commercial game.
4. **Guard the engine boundaries.** Keep course contact in Ride, pose in Rhythm, geometry in the rider factory and presentation in the two renderers. Move the remaining per-frame display decisions out of the large game controller only behind replay tests. Run `npm run check`, `npm run balance`, `node scripts/benchmark.js --stress --prizes`, the same command with `--uploads`, then `npm run benchmark`. The local Playwright course suite could not launch because Chromium was missing. Separate browser checks covered the two annotated desktop layouts, rider gear and the four-course replay. Cross-browser and physical controller coverage remain open.

## Reference points

- [SSX 3 play review](https://gamefaqs.gamespot.com/ps2/914646-ssx-3/reviews/62373) informed the focus on reading terrain and linking features. This is a qualitative benchmark. No original game code or assets were imported.
- [Jones Storm Chaser shape notes](https://ca.jonessnowboards.com/products/storm-chaser-snowboard-2025) informed directional nose and tail proportions. All prints and outlines are original.
- [GDC presentation on procedural posing](https://gdcvault.com/play/1022984/IK-Rig-Procedural-Pose), [Three.js cleanup guidance](https://threejs.org/manual/pages/cleanup.html) and [WebGL timer queries](https://developer.mozilla.org/en-US/docs/Web/API/EXT_disjoint_timer_query) informed the pose, ownership and measurement checks.
