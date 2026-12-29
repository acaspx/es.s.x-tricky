# SkyShredX 0.18.0 • Night descent

## First run

Choose **Change Mountain → Talgar Lights → Race**. Watch the lights and listen for the opening call. Try a rail exit into a grab, then look for the purple diamond on the left around 1,020 m. With a full signature meter, use **Shift + Enter** in the air over a gap. Give the board time to come back under your boots. On a big jump the music recedes into wind, then the landing brings back the beat, snow and board sound.

The new 2.56 km run is an original course inspired by [Shymbulak's floodlit skiing in Kazakhstan](https://shymbulak.com/en/news/436). Its three forks lead through six lines. Star Bridge and Moon Rift span 50 m and 58 m. Look for the Silk Road traverse and the Medeu Bowl challenge. Race, Trick Run, practice, challenges, rooms and the 12.8 km Summit Tour include Talgar. The Cup retains its four championship mountains so existing seasons keep their schedule. The five-mountain tour uses a separate best score. Old challenge replays use their original terrain.

## What to look and listen for

- Red **Ready**, amber **Set**, green **Go**. Immediate retries skip the countdown. Rooms respect the server clock. For regular offline runs, the clock, ghost and score lock at the line before the 0.86-second finish roll-out.
- The announcer has 31 calls, including 16 new recordings. Openings identify the mountain. A lead change, near miss, back route, full meter or clean link can earn a call. A single voice channel and a 6.5-second minimum between mid-run lines leave space for the ride. Events that have passed expire. Captions work with audio muted.
- The four existing instrumentals respond to charge, steepness, light and airtime. The music dips under speech and keeps its place during jumps. A 380 ms snow-contact envelope drives edge sound and mist together. A successful trick adds a landing impact and a chime tied to charge.
- All six riders react to scored tricks. Clean and standout landings change the strength of the gesture. Wipeouts suppress it. Reduced motion skips celebrations and the finish roll-out. The riders wear jacket graphics without packs or straps. The 42 deck kits remain binding-free.
- Across the five mountains, 28 added sweeps and dips change the approach to features. The field of view opens on fast descents and tightens in shade. Four local wind patterns vary repeat runs while collision geometry remains deterministic.

## Release assessment

**Functional tests passed. Sustained 60 FPS remains unverified.** CPU replay covers the simulation and scene update. Browser delivery includes rendering and presentation. Only the latter can establish the player's experience.

### Mechanics and geometry

Node 24.24.0, **npm run check**. All 171 tests passed. Coverage includes course bounds, banking, new calls, reactions, board return, six riders, five mountains, room finishes and replay compatibility. Geometry checks covered 744 poses with closed surfaces and outward winding, 91 launch lips and 65 rails with 10,605 contacts. The six-rider start rendered 333 rigid parts in eight visible instanced meshes. Locker tests saw 83–113 parts in up to seven batches. These counts exclude other scene work.

**npm run balance** simulated seven strategies per mountain. On Talgar, holding a grab scored 6,510 in solo play. Timing a grab switch scored 48,330. The centered signature and cork strategy scored 64,740, yet placed fifth in the separate race simulation versus second for the switch. The most valuable move for points can cost position. These scripted runs establish a skill incentive. Human playtesting is still needed for difficulty and controller feel.

### CPU and streaming

Use **npm run benchmark**, **node scripts/benchmark.js --stress --prizes** and **node scripts/benchmark.js --stress --prizes --uploads**. Each sample includes two 120 Hz steps and a scene update with a stub renderer. The upload metric measures dynamic buffer requests in the instrumented pass. It excludes driver work and is not total memory usage.

| Mountain | Six-rider stress p95 ms | Max ms | Race p95 ms | Race samples over 16.67 ms | Dynamic KiB/frame |
| --- | ---: | ---: | ---: | ---: | ---: |
| Kestrel Ridge | 2.410 | 10.892 | 0.930 | 5 / 4,666 | 158.1 |
| Ember Canyon | 2.581 | 7.908 | 1.072 | 1 / 4,998 | 157.8 |
| Prism Heights | 1.487 | 12.726 | 0.855 | 0 / 5,030 | 155.6 |
| Whiteout Pass | 1.792 | 14.600 | 0.957 | 0 / 4,961 | 178.4 |
| Talgar Lights | 1.304 | 7.798 | 0.958 | 0 / 4,800 | 159.5 |

The final stress pass had zero misses in 1,620 samples. Five full races had six misses in 24,455 samples. The worst combined time was 71.601 ms near 972 m on Ember. The scene update accounted for most of that spike. Investigate that transition and Kestrel around 93 m and 2,258–2,265 m with allocation and frame traces. An earlier pass had two stress misses and seven race misses. Small changes in these counts alone do not establish a speedup.

### Browser rendering

Run **npm run stress:browser** and serve the game locally with **npm start**. The cloud Chrome sample used **desktop-stress.html?width=1920&gear=prizes&diagnose=1&ticks=18**. Full 3D with MSAA, 1920 × 1080, ANGLE reporting RTX 3060. The accelerated test advances 18 simulation ticks per rendered sample, covering 648 ticks in 36 frames per course. All 30 rider/course combinations completed signature, tweak and cork coverage with no reported WebGL errors. The idle animation-frame median was 16.7 ms and p95 was 33.33 ms.

| Mountain | Observed FPS | Frame interval p95 ms | GPU p95 ms | Mean draws | Mean triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Kestrel Ridge | 1.5 | 1,216.40 | 589.63 | 42 | 128,019 |
| Ember Canyon | 1.7 | 616.60 | 344.43 | 42 | 114,891 |
| Prism Heights | 1.7 | 616.50 | 331.63 | 43 | 114,764 |
| Whiteout Pass | 1.4 | 1,549.70 | 834.21 | 41 | 109,557 |
| Talgar Lights | 1.7 | 633.10 | 357.06 | 43 | 129,711 |

All 180 measured intervals exceeded 25 ms. GPU time can overlap CPU time. Do not sum them. These results fail the rendering target in this environment. The accelerated test and remote graphics path cannot establish ordinary gameplay FPS or isolate the root cause.

### Engineering choices and next checks

The game keeps Three.js and Web Audio. Reusing the same terrain samples at one-metre intervals for rendering and physics keeps the lips aligned. Static chunks fill final-size typed arrays directly. Nearby scenery uses 64 m chunks. Rider details reuse the existing instance batches. Baked vertex shading, light pools and sky bounce avoid a shadow pass per lamp. Audio gain and filter ramps preserve the timing of the soundtrack.

1. Repeat **desktop-stress.html?width=1920&gear=prizes&ticks=2&runs=3** on a physical target desktop, then run with **&diagnose=1**. Compare frame spacing, GPU time and the cost of instrumentation. Record a live six-rider race with sound and HUD active. Check controller-to-frame delay and speaker balance in play.
2. Capture Whiteout and Kestrel in [Spector.js](https://github.com/BabylonJS/Spector.js). Isolate multisampling, snow overdraw and offscreen passes one at a time. Compare at the same camera position and resolution. Keep the shipping visual settings until a repeatable win is demonstrated.
3. Profile heap and GPU resource retention across repeated mountain changes, locker entries and retries. Confirm that retained buffers settle after warm-up. A small upload count does not prove stable memory.

Design references include [GDC's interactive music talk](https://www.gdcvault.com/play/1017729/Contextually-Driven-Interactive-Music-in), [Web Audio parameter ramps](https://developer.mozilla.org/en-US/docs/Web/API/AudioParam/setTargetAtTime), [Three.js instancing](https://threejs.org/docs/pages/InstancedMesh.html), [geometry batching](https://threejs.org/manual/pages/optimize-lots-of-objects.html) and [WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices).
