# How PeakShredX draws a line down the mountain

**0.52.0 · Graphics and camera review · December 29, 2026**

[Home](../README.md) · [Test protocol](Development.md) · [Release notes](Release-Notes.md)

## Rider fit and course detail · 0.52.0

The pelvis turns independently of the jacket. Grounded knees track the boots while the upper body can lean and counter-rotate. The extra landing compression lasts 270 ms and follows the simulation clock. Whole-body tricks retain their own contact targets. The boot orientation composes the deck rotation with each binding angle.

Each foot uses a sole plate and a mesh shared across all kits for the instep strap and low heel cup. A six-rider start submits 287 parts in ten visible instanced meshes. The Locker uses 58 to 81 parts in up to eight batches. The stands use the existing opaque scenery pass. WebGL bakes the light pools into terrain colours, while Classic projects the same panel data.

### Measured workload

The geometry comparison samples the main colour pass every 13 metres at 445 positions per course. The extra binding batch and stands added 0.83% to the mean triangle count across the seven runs. Draw calls rose by about one per frame. Counts exclude shadows. The timing column comes from a separate 324-sample carve and landing stress test per course, on the CPU with a matrix-only driver. No combined sample exceeded 16.67 ms. These figures do not measure GPU rendering, display FPS or phone performance.

| Mountain | Triangles 0.51 | Triangles 0.52 | Draws 0.52 | CPU p95 (ms) |
|---|---:|---:|---:|---:|
| Kestrel Ridge | 62,286 | 62,876 | 28.90 | 3.538 |
| Ember Canyon | 61,321 | 61,830 | 30.79 | 1.900 |
| Prism Heights | 62,320 | 62,726 | 31.51 | 1.821 |
| Whiteout Pass | 57,858 | 58,253 | 29.58 | 1.956 |
| Talgar Lights | 63,017 | 63,605 | 30.63 | 1.458 |
| Everest Icefall | 60,039 | 60,461 | 30.71 | 1.579 |
| Saffron Rift | 51,922 | 52,506 | 28.92 | 1.329 |

Reproduce with `node scripts/benchmark.js --geometry` on each revision and `node scripts/benchmark.js --carve` on 0.52.0. Use `npm run check` to exercise both projections and binding geometry.

## Edge tracks and rider detail · 0.48.0

**Where to look.** Hold a carve on Whiteout Pass, then reverse before the cloud settles. The new edge should start cutting while the old spray continues on its original side. Compare skidding on snow with an icy section. An airborne board should leave a gap. Saffron Rift uses the same physics inputs with warm sand colours. Reduced motion suppresses the effect.

**Contact and displacement.** A sample stores nose slip, speed, edge pressure, surface grip and travel direction. The 3D renderer sweeps a strip perpendicular to the rider's path. Each cross section has six vertices for the compacted channel, two raised shoulders and the return to undisturbed snow. Height comes from the same triangle diagonal used to render the terrain. A bounded ring holds up to 64 samples for the player and 32 per opponent. Player marks fade over roughly 2.3 seconds, with a 42 m distance cap and earlier reuse on fast runs. The grooves are visual geometry. They never change race physics or remain for a later run. Powder and larger grains sample the recorded contact by birth time, so a reversal doesn't move old spray across the board. Classic uses the same edge model and projects recent cuts onto the canvas.

**Visibility.** The chase view checks the terrain at the lens and three points along its path. It tests the centre and two shoulder rays against nearby scenery triangles after rejecting distant strips and boxes. A hit shortens the follow distance immediately, with a 3.24 m minimum to preserve framing. The camera eases back out. A small moving prop crossing the line of sight can be omitted for that frame. The controller resets on seeks and leaves the flyover and preview camera independent. A centre-in-frame check alone cannot rule out every partial occlusion.

**Rendering budget.** The rider's hood shares the jacket mesh. Gloves and boots use the existing batches. The wrist follows the solved forearm, while the binding follows the deck independently of the boot. The pack test groups 429 parts into ten visible draws. The bevel mesh switches from 108 to 44 triangles at chase distance by choosing an index range. Both levels retain outward winding and sealed faces. The 128 × 128 fabric and lacquer detail texture uses 10,936 bytes including the mip chain in BC1 or ETC2. Devices with neither extension use single-channel R8. The 512 × 512 snow texture uses R8 instead of RGBA8, reducing its base level from 1 MiB to 256 KiB. The colourful printed deck and bib artwork retain their resolution.

### Seven-course measurement

The triangle columns are mean colour-pass submissions at 445 positions per course. The last four columns are **95th-percentile milliseconds of CPU wall time** for two physics ticks plus scene preparation. The two pack columns cover 324 frames per course with six equipped riders carving and landing supers. Nova leads the desktop pack and Cosmo leads the portrait pack. Both use full quality. The matrix driver excludes rasterization, audio, the HUD and presentation.

| Course | 0.47 triangles | 0.48 triangles | 1080p | Portrait | Desktop pack | Portrait pack |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Kestrel Ridge | 76,234 | 71,818 | 0.667 | 0.552 | 2.176 | 2.196 |
| Ember Canyon | 75,532 | 70,986 | 0.538 | 0.480 | 1.384 | 1.430 |
| Prism Heights | 76,016 | 71,403 | 0.518 | 0.469 | 0.976 | 1.265 |
| Whiteout Pass | 70,754 | 66,166 | 0.495 | 0.521 | 0.961 | 1.201 |
| Talgar Lights | 77,078 | 72,644 | 0.529 | 0.517 | 0.901 | 0.942 |
| Everest Icefall | 74,441 | 70,109 | 0.481 | 0.520 | 1.086 | 1.150 |
| Saffron Rift | 64,430 | 60,068 | 0.489 | 0.433 | 0.911 | 2.011 |

Mean colour-pass triangles fell from 73,498 to 69,028, down 6.1%. Draws averaged 30.09 versus 30.29 before. Across a full descent on each course, 10 desktop and 11 portrait CPU samples exceeded 16.67 ms out of 78,108 per layout. Two additional pack samples exceeded that threshold out of 4,536. See [browser results](Playtest.md) for the separate display measurements.

Run the following commands with the project's supported Node version.

```sh
node scripts/benchmark.js --shared --geometry
node scripts/benchmark.js --shared --full --camera --thread
node scripts/benchmark.js --shared --mobile --camera --thread
node scripts/benchmark.js --shared --carve --prizes --camera --thread
node scripts/benchmark.js --shared --mobile --carve --prizes --camera --thread --cosmo
```

## Prior review · 0.47.0

## Where to look first

Run Whiteout Pass with Dom. Turn across the first bank and follow the board into the next dip. Watch the horizon as the board crosses the lip. Now preview a move in the Locker. A thin line of light should travel across the deck as it turns, the stitches should bend with the sleeve and the goggles should catch the horizon. In 3D Full quality, compare the cliffs on Ember Canyon with the ice on Everest Icefall.

The most disruptive issue in the test runs was a sudden change in camera pitch on Whiteout. The most visible material issue was identical lighting on printed artwork at every angle. Both changes fit the existing WebGL 2 renderer. They leave the 120 Hz simulation, collisions, scores and saved ghosts alone.

## Camera

The old view coupled the current ground grade directly to the field of view and pitch. A short feature could move the entire horizon. The new controller in [rhythm.js](../src/rhythm.js) samples the chosen line, including its offset and width, approximately 21–34 metres ahead. A second, nearer sample estimates slope. Steering moves the rider immediately. The camera looks into a turn using the path and the direction of the nose, then eases back to the landing.

The [Cinemachine documentation on damping](https://docs.unity3d.com/ja/Packages/com.unity.cinemachine%402.6/api/Cinemachine.Cinemachine3rdPersonFollow.Damping.html) treats axes independently. Its [look-ahead notes](https://docs.unity3d.com/ja/Packages/com.unity.cinemachine%402.6/api/Cinemachine.CinemachineFramingTransposer.m_LookaheadTime.html) describe how small animation errors can become camera jitter. PeakShredX uses course geometry for prediction, which lets the rider spin or flip without pulling the camera off line.

| Control | Response in the chase view |
| --- | --- |
| Turn | Fastest easing, with a bounded turn rate. A smaller lateral offset keeps the rider in a phone's narrow frame. |
| Bank and pitch | Slower bank than yaw. A separate pitch filter limits abrupt movement on steep slopes. |
| Field of view | The slowest easing. Speed, airtime and the signature pose share one lens target. |
| Clearance | A terrain sample behind the board raises the eye as needed. The view tilts back toward the rider. This approximation can miss objects away from the sampled lane. |
| Recovery | Course changes, retries and large time or position jumps discard stale motion. Reduced motion removes extra lean and lens effects. |

[WebGL](../src/alpine.js) and [Classic](../src/world.js) share the controller. The 2D projection uses its lead, heading, bank, plunge and lens outputs. The 3D projection can also pitch independently. The menu hero shot has its own choreography.

### What changed on the seven runs

Absolute differences between adjacent camera samples, in degrees. The same scripted six-rider race ran at two simulation ticks per presented sample on each build. There were 78,108 samples and 78,101 adjacent pairs. Each cell shows 0.46.0 → 0.47.0. The 99th percentile, or p99, excludes the most extreme one percent of differences.

| Mountain | Samples | Pitch p99 | Worst pitch | Worst field of view |
| --- | ---: | ---: | ---: | ---: |
| Kestrel Ridge | 10,880 | 0.680 → 0.651 | 1.035 → 1.010 | 5.230 → 0.522 |
| Ember Canyon | 11,164 | 0.801 → 0.747 | 1.118 → 1.078 | 4.688 → 0.544 |
| Prism Heights | 11,290 | 0.730 → 0.655 | 1.112 → 1.072 | 5.567 → 0.484 |
| Whiteout Pass | 11,124 | 0.803 → 0.751 | 7.758 → 1.261 | 6.130 → 0.483 |
| Talgar Lights | 10,931 | 0.760 → 0.711 | 1.154 → 1.097 | 3.172 → 0.483 |
| Everest Icefall | 10,942 | 0.675 → 0.664 | 1.068 → 1.020 | 4.674 → 0.483 |
| Saffron Rift | 11,777 | 0.666 → 0.637 | 1.019 → 1.083 | 2.770 → 0.604 |

Saffron's single largest pitch step grew by 0.064°. Its p99 fell, as it did on every other course. The largest yaw step across all runs fell from 3.747° to 2.339° and roll from 0.543° to 0.233°. The projected point 0.8 m above the rider origin stayed in frame for every sample on both versions. That check cannot detect an obstacle between the rider and camera or a clipped board tip.

## Material choices

### Clothing and equipment

[Filament's cloth model](https://google.github.io/filament/main/materials.html) and the Khronos specifications for [sheen](https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Khronos/KHR_materials_sheen/README.md) and [clearcoat](https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Khronos/KHR_materials_clearcoat/README.md) give useful references for fabric edges and layered finishes. [crew.js](../src/crew.js) approximates these cues on the existing Phong shaders. These are stylized materials with no glTF runtime dependency.

- **Jackets and limbs.** Store two coordinates and a seam weight in three bytes per vertex before deformation. The stitching bends with the fabric. A soft edge sheen separates dark cuffs from shaded snow. Pixel derivatives fade the fine weave at distance.
- **Board and bib.** Scene lighting affects the ink. A narrow reflection sweeps over the harder top layer on the board. Bib prints stay softer. Some base colour remains in shadow to preserve rider identity.
- **Goggles and hardware.** The procedural horizon is fixed to the world as the camera banks. It suggests a reflection without capturing the scene again. A single finish byte distinguishes shiny hardware from matte boot panels within a shared batch. Replays keep their translucent ghost material.
- **Cost.** The standard six-rider grid still submits its 394 rigid parts in 10 visible instanced meshes. The rest of the scene, shadows and separate suits are outside that count.

### Snow and course geometry

[Deformable Snow Rendering at GDC](https://colinbarrebrisebois.com/wp-content/uploads/2022/06/gdc2014-deformable_snow_rendering.pdf#page=22) separates large surface shape from fine shading. This build keeps the collision surface fixed. At course construction, neighbouring vertices give each point two tangents. These account for uneven lateral spacing, turns and the offset of alternate lines. Matching the samples across strip boundaries removes a visible lighting seam.

The new four-byte terrain attribute combines ice, loose snow and two components of an encoded normal. It replaces a single ice byte. Across a complete 64 m strip with 957 vertices, the added payload is 2,871 bytes. A local curvature estimate darkens the bottoms of rollers. Glaze and loose patches use the handling fields. The fine grooves fade as the pixel footprint widens, following the principle in [GPU Gems on texture filtering](https://developer.nvidia.com/gpugems/gpugems/part-iv-image-processing/chapter-25-fast-filter-width-estimates-texture-maps).

Full quality adds wind ridges in powder and more pronounced ripples on sand. Only marked cliff faces get the near-field rock treatment. At Whiteout and Everest a shallow view offset separates internal and surface fractures, informed by [Daniel Pokladek's parallax ice study](https://danielpokladek.wordpress.com/2021/01/04/cracked-ice-shader-using-parallax-effect/). Ember and Saffron use fixed sediment layers. All four fade out by 56 metres and share the existing opaque pass. Trees and tall structures also pick up a baked tint from the local sky.

## How to reproduce the measurements

Run the following separately from the repository root on Node 24. For a historical comparison, use the same benchmark script in an isolated checkout of the previous revision.

```sh
npm run check
node scripts/benchmark.js --shared --full --camera
node scripts/benchmark.js --geometry --shared
node scripts/benchmark.js --shared --full --thread
node scripts/benchmark.js --shared --carve --prizes --thread
```

Two runs of the camera trace produced identical per-course summaries. Geometry uses 445 positions per course at 13 m intervals. The new framing exposes a slightly different set of triangles. Compared to 0.46.0, the largest increase in any course mean was 102 triangles and 0.04 draws. Adding the cliff shading to the revised camera build left the reported geometry counts unchanged. This follows the [WebGL batching guidance](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices). Fragment work still needs a GPU measurement.

The full-course matrix benchmark measured 0.479–0.568 ms per course at p95 for CPU simulation and scene updates. Seven out of 78,108 samples exceeded 16.67 ms. A separate six-rider stress test with prize kits, carves and supers measured 0.708–1.902 ms at p95 and three overruns in 2,268 samples. These wall-clock results vary with machine load. The driver excludes GPU rendering, sound, layout and display. Chrome preview checks covered the home screen, World Tour selection, a Whiteout quick race and the Whiteout and Ember preview materials.

## What to invest in next

1. **Measure a full mobile session.** Start with the game's GPU draw sample under Show frame rate. Compare the same rider and course at the same buffer size on iOS Safari, Android Chrome and a laptop with integrated graphics. Repeat after ten minutes. Capture a gate, bank, tunnel exit and six-rider landing. Use [Spector.js](https://github.com/BabylonJS/Spector.js) in a development browser to inspect overdraw and program switches separately from timing. Record p95 frame intervals, long frames and control response. A 60 Hz display has 16.67 ms per frame for the entire game. If shading is the bottleneck, fade the near-field detail sooner before reducing rider resolution.
2. **Give the rider a stronger silhouette.** The remaining gap in close-ups is the outline of the mittens, hair, boots and jacket collar. Pilot a shaped glove and articulated cuff on Dom and Nova. Bake the fine folds into a shared normal and roughness atlas. Test binding contact on both stances and inspect at race distance before rolling this out to all eight riders. Use the existing lower-detail rival meshes at distance.
3. **Protect the landing in extreme cases.** Test the centre and both board tips against the projected landing zone in portrait and landscape. Add a short, swept camera clearance probe for the few cases where a branch wall, tower or overhang crosses the line of sight. Compress camera distance quickly and ease it back out. Include high rails, failed launches, retries and reduced motion. Do not steer the rider with this probe.
4. **Add persistent short tracks to powder.** Prototype a small scrolling, world-anchored contact mask around the player. Stamp only board contact, clear on seek, fade with snowfall and suppress it on ice and in the air. Start with the player's track before adding opponents. Stop if memory bandwidth or aliasing hurts the mobile test.
5. **Make SDK changes conditional on measurements.** Try [KTX2Loader](https://threejs.org/docs/pages/KTX2Loader.html) with one authored 3D atlas if texture residency is the constraint. Compare upload time, decoder cost and offline compatibility against the current procedural canvases. Preserve the static ZIP path. Broad WebGPU adoption would require a larger port. The [Three.js WebGPU guide](https://threejs.org/manual/pages/webgpurenderer) explains why the present shader hooks need Node Materials and TSL. First isolate the snow and one rigged suit in a feature branch and verify parity for the shared depth and colour passes. Keep WebGL 2 and Classic available throughout that evaluation.
