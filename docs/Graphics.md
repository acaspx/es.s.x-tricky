# How PeakShredX draws a line down the mountain

**0.47.0 · Graphics and camera review · December 29, 2026**

[Home](../README.md) · [Test protocol](Development.md) · [Release notes](Release-Notes.md)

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
