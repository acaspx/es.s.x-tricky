# SkyShredX 0.40.0 · Whiteout Pass review

[Home](../README.md) · [Playtest history](Playtest.md) · [Performance tools](Development.md)

**The original Whiteout outlier did not repeat. The slow display did.** On the same short stretch, the previous renderer averaged 5.1 and 3.4 ms of JavaScript per frame. The new renderer averaged 4.3 ms twice. The median gap between frames stayed near one second even for an empty WebGL clear. We removed avoidable storm work, kept full visual density and added a way to isolate GPU costs. This evidence cannot establish a sustained 60 FPS or attribute the original slowdown to snow.

## What changed for the player

| Failure to provoke | Decision and check |
| --- | --- |
| A small correction starts too late, then overshoots | When pressure differs from the loaded edge, raise the turn response in proportion to unused stick travel. Blend the assistance down on ice. The original radius, neutral coast and lateral speed cap remain. |
| Reversing a key jerks the board | Soften the peak change of lateral velocity and give the middle of the transfer more authority. Lead with the head and forearm and let the shoulders unwind while the board goes flat. Suppress the new articulation during reduced motion. |
| A held stick crosses 0.35 twice in flight | Keep the command active down to 0.27 in the same direction. A new command still requires 0.35. The test shakes the stick around the threshold while a landing carve is available, then releases and commands the opposite side. |
| One late press becomes no jump or two jumps | Preserve a Manual or Pro release during the final 140 ms through 160 ms of landing recovery. A release near 120 ms survives once. A 170 ms release expires. Space used for a grab retains the chord lock. There is no change to bail or catch thresholds. |
| Buffered takeoff leaves a tall ramp halfway up | Use the final 2.5 m of ordinary flight ramps. The test taps just before the base of 63 faces across the seven mountains. Charging still requires a well-timed manual release for a perfect pop. Keep kickers quick and leave the gap, wire and drop windows calibrated separately. |
| A settings change alters a friend's replay | New input logs use format 22. Older logs keep the previous turn, command and jump rules. A pre-update Whiteout sprint still takes 903 ticks with the same checked lateral sample. Existing local records remain in place. |

### Measured edge response

Nova started at 10 m on each course at 25, 35 and 44 m/s, in both directions, with three steering magnitudes. Hold for 30 ticks and reverse for 24. For each magnitude, these are means over 42 trials. Lateral speed is measured in simulation lane units per second. The crossing time is quantized to 8.33 ms per trial. These values describe simulation response and exclude display and controller latency.

| Stick | Speed after 50 ms, old → new | Time to cross neutral, old → new | Peak per-tick velocity change on reversal, old → new |
| --- | ---: | ---: | ---: |
| 25% | 0.878 → 1.051 | 61.1 → 50.0 ms | 0.401 → 0.514 |
| 55% | 2.180 → 2.473 | 58.3 → 47.2 ms | 1.321 → 1.715 |
| 100% | 4.574 → 4.574 | 50.0 → 44.4 ms | 3.800 → 3.506 |

Small reversals are more assertive. Check whether riders using short-travel sticks feel twitchiness on exposed ice before increasing the gain. All full-input trials had a lower maximum reversal step. The same time-stamped key trace is checked at 1, 2, 30, 60 and 144 Hz. An identical simulation trajectory on slow displays still feels delayed when few frames arrive.

## Character and course review

- **Rider silhouette.** Lead edge changes with a small head turn, a lift through the legs and a counterbalancing wrist. Leave boots, binding contacts, signature grips and the deck transform with the existing joint solver. The suite checks 2,480 garment poses, 56 board kits, both signature variants and six-rider batches.
- **Fabric and goggles.** Bake hem, cuff and fold shading into existing vertex colours. Clamp bright colours before storage in normalized bytes. Widen and soften the reflected ridge according to pixel footprint so small highlights travel across the lens more smoothly. No added mesh or material pass.
- **Turns and landings.** Use actual wall height to shade the transition and lift the crest on the 3D surface. Classic uses a deeper transition colour. Narrow ice scores fade as the pixel footprint widens. Keep the contact geometry and course landmarks intact.
- **Blizzard.** A shared window of 36 pairs of centre-line samples follows the board. Only newly entered metres need new samples. Restore the whole window on a reverse seek or a large skip. The vertex shader locates each flake in the moving 33 m volume and rejects fully faded billboards. The maximum stays at 540 on Whiteout and Everest. Classic caches static weather seeds. The shared sky layer skips unchanged position and opacity writes.
- **Menu.** A single keyline, short bevel and soft shadow replace the offset stack. Story and Cup use white lettering, Trick Run uses dark lettering on the pale face. The same rule covers Peak Cup and the narrower alternative Cup labels. Verified the wide menu with Freestyle Cup selected in the local test profile.

## Browser comparison

Run Full quality at 1280 × 720, device scale 1, Nova with five opponents, starting near 153 m. Hold right and advance two fixed ticks per draw. Use five warm-ups, then 18 measured intervals per Whiteout pass in old, new, new, old order. Other courses use ten intervals. The idle control uses 35 intervals and the clear uses 14. This isolated comparison held gameplay constant and excluded the normal HUD and audio. No per-frame pixel reads. These short samples are diagnostic only.

| Course or control | Median frame interval (ms) | Mean JS (ms) | FPS |
| --- | ---: | ---: | ---: |
| Idle callbacks | 16.6 | 0.0 | 55.7 |
| Blank WebGL clear | 1,015.5 | 0.1 | 1.7 |
| Whiteout old A | 1,016.6 | 5.1 | 1.0 |
| Whiteout new A | 1,016.5 | 4.3 | 1.0 |
| Whiteout new B | 1,016.2 | 4.3 | 0.9 |
| Whiteout old B | 1,016.2 | 3.4 | 1.3 |
| Kestrel Ridge | 1,016.5 | 4.3 | 1.0 |
| Ember Canyon | 1,016.8 | 6.4 | 1.0 |
| Prism Heights | 1,015.7 | 3.6 | 1.6 |
| Talgar Lights | 1,017.8 | 4.8 | 1.0 |
| Everest Icefall | 1,016.7 | 10.9 | 1.0 |
| Saffron Rift | 1,016.4 | 3.8 | 1.0 |

Both Whiteout builds averaged 94,602 triangles and 29 draw calls. A separate **live Pro Trick Run** with the HUD at 1363 × 936 reached 357 m and banked 240 points after an Indy. The pause display reported 2 FPS across 25 frames, with p95 values of 8.5 ms for updates, 10.0 ms for scene and HUD work and 1,011.5 ms between frames. The two available GPU draws reported a p95 of 140 ms. Two samples cannot describe a distribution. GPU work can overlap the other intervals, so do not add these figures. The run confirms that expensive rendering can coexist with long waits outside the measured game work.

## Regression results

All 299 automated tests passed. The scripted review finished 136 runs. The 28 hands-off runs and seven tuck-only runs earned zero points. All seven timed grab lines finished without a bail and scored 539,020 combined. On each course, a deliberate gate line beat the straight drive, and the rail cutback beat the gate line. Times below are simulated seconds for Nova with Assisted controls. These are repeatable comparisons, not estimates of human ability.

| Course | Drive | Gates | Cutback | Timed grab points | Bails from mashing |
| --- | ---: | ---: | ---: | ---: | ---: |
| Kestrel Ridge | 172.90 | 164.03 | 160.23 | 76,000 | 3 |
| Ember Canyon | 176.44 | 163.52 | 160.82 | 55,760 | 0 |
| Prism Heights | 167.05 | 164.66 | 161.62 | 91,800 | 1 |
| Whiteout Pass | 172.43 | 165.30 | 162.61 | 92,430 | 0 |
| Talgar Lights | 172.59 | 165.90 | 161.74 | 84,840 | 2 |
| Everest Icefall | 169.82 | 161.71 | 159.49 | 56,160 | 1 |
| Saffron Rift | 170.91 | 165.75 | 161.86 | 82,030 | 0 |

**Tradeoffs.** One guided Prism race changed from first at 169.12 s to second at 169.17 s. We kept the finish rules unchanged. A blind tap every 40 ticks now yields seven bails across seven trick runs, up from four. The additional misses occurred on Kestrel, Prism and Talgar. This deserves a novice playtest on Kestrel. A separate Pine Falls regression during development showed that starting a gap jump half a metre earlier could lose the crossing. We restored the gap windows and verified all 24 crossings with eight riders and both tested control settings. Other checks cover 759 ramp approaches, rail transfers, air chords, prewind, signatures, landing recovery, old replays and close finishes.

### CPU and geometry work

For a full six-rider run, the matrix driver executes two physics ticks and one scene update per sample. The stress replay adds six tightly grouped carving riders with prize equipment and signature landings for 324 frames per course. Values below are elapsed CPU-side timings, excluding actual GPU rendering, HUD and audio. Requested buffer updates exclude initial allocation and shader uniforms.

| Course | Full-run p95, old → new (ms) | New stress p95 (ms) | Buffer requests, old → new (KiB per stress frame) |
| --- | ---: | ---: | ---: |
| Kestrel Ridge | 0.572 → 0.515 | 1.746 | 86.9 → 86.3 |
| Ember Canyon | 0.458 → 0.644 | 1.346 | 86.2 → 85.5 |
| Prism Heights | 0.448 → 0.492 | 1.360 | 87.3 → 86.9 |
| Whiteout Pass | 0.418 → 0.448 | 0.836 | 90.3 → 85.0 |
| Talgar Lights | 0.527 → 0.481 | 1.110 | 86.5 → 85.8 |
| Everest Icefall | 0.407 → 0.408 | 0.957 | 87.5 → 82.8 |
| Saffron Rift | 0.397 → 0.445 | 0.854 | 86.9 → 85.7 |

A 540-flake origin buffer could request 6,480 bytes on a wrap. The new shared path uses 288 bytes of uniforms when submitted, plus one additional clock component. There is no longer a dynamic origin attribute. The smaller buffer workload did not translate into a consistent timing win. In the final seven-course sweep, 17 of 76,523 CPU-side samples exceeded 16.67 ms. Ten occurred on Kestrel, which runs first. Whiteout had two at 1,343 m and 2,493 m. Recheck cold starts separately before attributing outliers to geometry or collecting more pictures of the same frame.

Run these from the repository root with Node 22.13 or later. Run timing passes one at a time.

```sh
npm run check
npm run --silent review:runs > runs.json
node scripts/benchmark.js --shared --full --thread
node scripts/benchmark.js --shared --carve --prizes
node scripts/benchmark.js --shared --carve --prizes --uploads
```

With only Whiteout enabled in fresh processes, the same full-run command in old, new, new, old order produced p95 values of 0.542, 0.619, 0.668 and 0.663 ms. The p99 values were 1.649, 1.085, 1.184 and 1.594 ms. Outliers above budget varied from zero to four per run. The mixed results support the buffer reduction claim and leave the cause of the original stall open.

## Research and design decisions

These sources informed the tests and the choices below. The response constants and new code are specific to SkyShredX.

| Question | Evidence and application |
| --- | --- |
| How should the player set up a jump? | The [SSX 3 manual](https://db.hfsplay.fr/files/2019/09/04/SSX_3_SFCIfyj.pdf#page=5) and [gondee’s player guide](https://www.neoseeker.com/ssx3/faqs/67938-ssx-3-a.html) describe charged jumps and winding a rotation before takeoff. Separate the steering decision, release timing and grab. Preserve a meaningful difference between a held charge and a perfect release. |
| Why can equal friction make a turn feel like a slide? | [Unity’s snowboard physics discussion](https://discussions.unity.com/t/simulating-snowboard-or-sledge-physics/812865) identifies the difficulty of treating movement along and across the board equally. [Soul Ride](https://github.com/Echelon9/soulride) provides a physics-based snowboarding reference. Keep lateral grip, heading and forward speed separate in our arcade model. |
| How much forgiveness is useful? | [Maddy Thorson’s timing examples](https://maddythorson.medium.com/celeste-forgiveness-31e4a40399f1) and [a Godot jump-buffer edge case](https://forum.godotengine.org/t/jump-input-buffer-implementation/20747) show why the moment of release matters. Check both sides of the input window and keep multi-button tricks from replaying a jump. |
| What happens on a slow screen? | [Fixed time steps](https://gafferongames.com/post/fix_your_timestep/) and [spring response](https://www.theorangeduck.com/page/spring-roll-call) motivate the fixed 120 Hz clock and exponential response already in the game. Change the response while an edge is loading. Do not change the physics rate to chase browser FPS. |
| Where should motion originate? | [Procedural pose animation](https://gdcvault.com/play/1022984/IK-Rig-Procedural-Pose) and the [ozz-animation foot IK sample](https://github.com/guillaumeblanc/ozz-animation/blob/master/samples/foot_ik/sample_foot_ik.cc) separate body intent from limb constraints. Keep the deck authoritative and test both boots and hands while animating the upper body. |
| How can bright ice stay legible at speed? | [GPU Gems on pixel footprint](https://developer.nvidia.com/gpugems/gpugems/part-iv-image-processing/chapter-25-fast-filter-width-estimates-texture-maps) informs highlight filtering. [GDC’s deformable snow talk](https://gdcvault.com/play/1021004/Deformable-Snow-Rendering-in-Batman) is a reference for future track impressions. For now, prioritize reading the wall shape over adding a deformation pass. |
| Does heavy snow explain the stall? | [Three.js overdraw discussion](https://discourse.threejs.org/t/fps-drops-when-zooming/21172/5), [WebGL guidance](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) and the [WebGL 2 timer specification](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/) identify separate fragment, submission and scheduling costs. Drop only invisible billboards. Poll one outstanding query on later frames, skip invalid results and keep the probe off by default. |

## Next tests, in priority order

1. **Reproduce on physical hardware.** On an integrated laptop GPU and a discrete GPU, run a blank control, then three 90-second passes through Whiteout and Kestrel at matching 1280 × 720 Full quality. Record device, browser, refresh rate, resolution and temperature conditions. Compare cold and warm starts. Use Display → Show frame rate and pause for the separate distributions. Repeat with measurement disabled. Aim for 60 Hz delivery with p95 at or below 16.7 ms and fewer than 1% of intervals over 25 ms. Capture a representative slow frame with [Spector.js](https://github.com/BabylonJS/Spector.js) if the GPU row is high. Inspect browser frame scheduling when the blank control also fails.
2. **Blind-test the smaller steering inputs.** Include keyboard, short-travel stick and touch. Use Whiteout’s Rime Wall, wind tunnel route and first long ice approach. Track overshoots, wrong-lane commands, late launches and whether riders can reliably call the landing side. Include novice Kestrel runs with repeated Trick taps. Keep time trials and player impressions separate.
3. **Review graphics in motion.** Compare a moving capture of the same edge transfer in daylight, at night and in a tunnel. Check for a disappearing inside glove, a boot separating from a binding, flicker at the outer wall and a bright ice highlight that hides the release stripe. Verify the compact Cup label on a narrow screen. Prioritize those failures before adding more particles or a second lighting pass.
