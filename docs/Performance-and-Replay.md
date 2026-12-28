# Driftline 0.7.0 — mountain graphics and frame pacing

## What to look for

The course plates use the menu’s condensed lettering, profile plots, numbered panels and ruler marks. On Kestrel the birds move in a loose formation. On Ember they circle in rising air. On Prism a survey airship crosses the skyline. The crowd wave follows the stands and grows with applause. Nova and Jett have double-sided printed boards. **Locker → Flip board** shows the artwork before you ride. This update leaves controls, course physics, race rules and scoring unchanged.

## Full-quality measurements

One paired pass on the same host compared 0.6.1 with 0.7.0 in Chromium 149 using the SwiftShader software renderer. Each run started a six-rider race at 1280 × 720, with 12 seconds of automatic downhill riding. Both builds stayed in full-quality 3D through the run. The draw counts are separate Spector.js captures at 28 m, 390 m and 820 m respectively.

| 0.6.1 → 0.7.0 | Draw calls | Average FPS | p95 frame interval (ms) | p99 frame interval (ms) |
| --- | ---: | ---: | ---: | ---: |
| Kestrel Ridge, day | 40 → 34 | 10.6 → 15.4 | 210.2 → 125.0 | 305.6 → 249.6 |
| Ember Canyon, day | 43 → 32 | 13.0 → 16.1 | 172.6 → 133.5 | 291.1 → 204.1 |
| Prism Heights, night | 44 → 36 | 11.0 → 14.9 | 223.6 → 147.4 | 279.3 → 187.5 |

**60 FPS remains unverified on hardware.** The software renderer missed the 16.67 ms target on every course. These short samples cover 325–352 m and vary with host load. Frame intervals measure the time between consecutive game draws. Averages alone cannot establish smooth presentation. The worst Kestrel interval increased from 332.4 to 335.8 ms.

In the full-course CPU test, two physics ticks plus the scene update at the 95th percentile took 1.062 ms, 0.812 ms and 0.692 ms respectively. Three of the 8,864 samples crossed 16.67 ms, all on Kestrel. This test uses a stand-in renderer and excludes GPU work, audio, UI and presentation. In the fixed scenes, stats-gl measured median CPU submission times of 1.8, 1.7 and 2.1 ms. Only 18, 26 and 16 of 40 GPU queries resolved. Average time for resolved queries rose on Kestrel and Prism and fell on Ember, so the captures do not establish a GPU speedup.

## How the renderer handles the new details

- The game paints boards, race bibs and signs once, then reuses their images. Rival boards share one print with individual tints. Multiplayer boards keep their own artwork.
- Two indexed draws cover fixed lit props and unlit markings. The camera selects a contiguous range of 64 m sections in each buffer. Snow keeps its own smaller buffers for the moving shadow.
- Contact shadows, rival labels and fresh tracks each use a single reusable mesh. The track history stores up to 32 samples per rider and breaks on takeoff, rails and retries. Fabric deforms on one shared mesh. The new moving landmarks use instancing and respect reduced motion.
- The full-quality resolution limit, snow filtering, particle counts and shadow resolution are unchanged. Use **Settings → Show frame rate** and pause offline to inspect timing on the target device. Follow [the test procedure](#reproduce-on-a-target-device) below for full runs and retries.

---

# Driftline 0.6.0 — frame pacing and replay value

## What changed

A fresh turn in the final 450 ms of an assisted trick or 290 ms in Manual can turn the landing into a carve. Three new banked lines reward exploration. **Challenges** offers 30 sections across the three courses, rotating dailies and replay links. The [play guide](../README.md#challenges-and-hidden-lines) explains the controls. For a playtest, count voluntary retries, successful carves and changes of route. The effect on retention is still unknown.

For graphics, the build reuses indexed geometry for rigid props, optimizes index order for rider parts, draws snow early to reject obscured fragments and batches the luminous night markers. No resolution cap, shadow setting, texture or particle budget was reduced for these measurements. The existing Auto mode can still reduce detail on slow devices.

## Full-quality comparison

One paired test on the same host, Chromium 149 using SwiftShader, 1280 × 720, Full 3D, 12 seconds per course from the start of Race with five rivals and no steering. Both runs kept the 3D renderer and full buffer size. Lower intervals are better.

| 0.5.1 → 0.6.0 | Average FPS | p95 frame interval (ms) | p99 frame interval (ms) |
| --- | ---: | ---: | ---: |
| Kestrel Ridge | 14.5 → 15.0 | 140.6 → 136.9 | 216.3 → 242.3 |
| Ember Canyon | 13.1 → 13.8 | 171.3 → 158.7 | 279.2 → 264.1 |
| Prism Heights | 12.0 → 14.3 | 182.3 → 151.0 | 224.8 → 177.3 |

This software renderer missed the 16.67 ms budget for 60 Hz. The averages and p95 improved in this sample. Kestrel's p99 worsened. The short runs cover roughly 345 m and show substantial variance. No hardware GPU was available to establish a sustained frame rate.

In separate fixed-scene Spector.js captures, draw calls were 40 → 40 at 28 m on Kestrel, 43 → 43 at 390 m on Ember and 55 → 44 at 820 m on Prism. All draws in the updated captures were indexed. Before capture, stats-gl measured median CPU submission of 1.9, 1.8 and 1.8 ms respectively. Only 17–30 GPU timing queries per 40 samples resolved. Neither submission time nor a partial set of GPU samples measures frame delivery.

## Reproduce on a target device

These optional development dependencies stay out of the game. The generated mesh tables are checked in.

```sh
npm install --no-save --package-lock=false playwright spectorjs@0.9.33 stats-gl@4.2.3 meshoptimizer@1.3.0
npx playwright install chromium
npm run meshes
git diff --exit-code -- src/mesh-layout.js
npm run check
HEADED=1 npm run profile
HEADED=1 npm run benchmark:browser
HEADED=1 WIDTH=1920 SECONDS_PER_RUN=70 npm run benchmark:browser
```

Check the reported GPU. Compare the same device, refresh rate, quality and buffer size over at least three cold starts and three retries per course. Repeat with a shared ghost, the violet bank, spray and the night tunnel. Inspect browser traces for dropped presentations, especially on Kestrel. Use Full for acceptance and evaluate Auto separately. Run with SOFTWARE_GL=1 for the software comparison.

---

# 0.5.1 design study and historical measurements

The earlier study below records the initial hypotheses and the baseline before the four gameplay changes.

## What would make the next run feel different?

**Let players land into their next turn.** In the current game the first fork already offers two different rewards. Fir Crest pays 700 extra base points for a trick landing. Otter Run pays boost for weaving through two gates. The most interesting new decision is how a trick on the approach sets up the next few seconds of riding.

### First experiment, Kestrel Ridge

1. Use the existing ramp on the right at 226 m, the left pad at 230 m and the split at 266 m. Mark where the two routes lead before takeoff. Preserve a simple straight approach on either side.
2. After the last rotation, let a brief steering input set an edge for touchdown. A clean landing carries momentum into that carve. Neutral keeps the current landing. Do not turn a held spin into an unexpected steering command. Provide the same cue for keyboard, controller and touch, with a wider timing window in Assisted.
3. A rider can set up the next launch on Fir Crest or drive through the first gate on Otter Run. The route locks at 266 m, often while airborne. Preview the intended side before the divider and apply the carve within the selected corridor. Test fast and slow approaches so a late landing never crosses the barrier.
4. Show the result through the board angle, a short spray arc and a directional mark that also works with sound off and reduced motion. Keep the reward tied to speed through the turn. Avoid an extra button, resource meter or mandatory timing check.

**Give the rider a reason to press Retry.** Compare the exit from the fork at 458 m with the player's best on the same branch. A result like “Otter Run · 0.34 s faster · missed gate 2” explains what to try next. Offer a direct retry from the approach using the existing practice system, or show the opposite branch. Save a practice ghost independently of the full race record. Later, let friends challenge one another on a specific section with equal starting speed and gear.

These are design proposals. This performance release preserves scoring, controls, physics, records and multiplayer rules.

### Why test this?

- [Ryan, Rigby and Przybylski, The Motivational Pull of Video Games](https://www.rochester.edu/warner/lida/wp-content/uploads/2022/11/02bfe513dd59366750000000.pdf) link perceived choice and competence to enjoyment. In their multiplayer study, social connection also mattered. This supports testing a skill riders can express in different ways. It cannot predict Driftline retention.
- Roll7 describes [branching paths and hidden opportunities](https://blog.playstation.com/2021/04/14/flip-grind-and-bust-tricks-through-your-own-adventure-in-olliolli-world-this-winter/) and [practising from checkpoints and studying replays](https://blog.playstation.com/?p=360511) in OlliOlli World. A useful transfer is to practise one hard transition, then try to link the entire descent.
- [Megagon on designing Lonely Mountains: Snow Riders](https://www.sixoneindie.com/post/interview-with-the-developer-of-lonely-mountains-snow-riders) describes how trick scoring made a slower route attractive. At each Driftline split, test whether a time trial and a trick challenge lead experienced riders to different choices.
- [Trackmania's Track of the Day criteria](https://doc.trackmania.com/play/what-is-totd/) emphasize readable directions, distinct tracks and recoverable mistakes. A player who misses the setup should be able to finish both paths and immediately understand where time was lost.

### Playtest before expanding

Alternate the order of the current and prototype versions across first-time and experienced riders. Give each player an unprompted ten-minute session per build. Keep course, controls, graphics and starting speed matched. Record voluntary retries after a finish separately from retries after a crash. Watch the chosen route, successful gate sequences, clean landings, first finish and whether players can explain their next attempt. Ask which line they would come back for. With consent, check whether they return for a second session.

Keep the mechanic only if more riders intentionally replay a section and can reproduce their chosen line, without harming first finishes or increasing accidental spins. Check each control scheme separately. A higher restart count paired with more crashes is a warning. No tracking has been added to the game.

## Where the frame time went

The simulation runs at 120 steps per simulated second. At a 60 Hz display the entire frame has about 16.67 ms, including two typical simulation steps, scene updates, draw submission, rendering and compositing. A standalone CPU timing run of 2,880 samples per course measured 0.47–0.71 ms at the 95th percentile for two steps and a scene update with a stand-in renderer. The browser measurements below include much more work. Rendering was the main constraint here.

- A 64 m snow strip now stores 957 vertices and reuses them for the same 1,792 triangles. Previously it stored 5,376 vertices. The slope, winding, texture coordinates and collision surface are unchanged.
- The shadow pass reuses terrain buffers and limits the receiving area around a solo rider. Online races keep the wider coverage. The snow texture is prepared once in linear light and reused across course changes.
- The camera skips off-screen scenery and riders. Small round details on computer opponents use fewer triangles when their projected radius falls below 4.5 pixels and return to full detail above 5 pixels. This protects the silhouettes of nearby opponents and avoids repeated switching.
- The sky moves as a separate layer. Progress markers use transforms. Resizing avoids duplicate drawing-buffer allocations. Classic batches snow strokes and caches unbanked sky views.

### Browser test

Matched full-quality software rendering comparison, one run per build on each course. Lower frame intervals are better. The p95 column is the interval at the 95th percentile, so about 5% of intervals exceeded it.

| Course | FPS 0.5.0 → 0.5.1 | Median ms | p95 ms | p99 ms |
| --- | --- | --- | --- | --- |
| Kestrel Ridge, day | 11.7 → 15.0 | 91.6 → 66.2 | 165.8 → 129.2 | 188.1 → 186.6 |
| Ember Canyon, day | 10.0 → 11.7 | 105.9 → 79.2 | 202.9 → 225.4 | 270.0 → 270.8 |
| Prism Heights, night | 9.3 → 13.2 | 115.9 → 78.2 | 199.3 → 161.4 | 262.9 → 197.9 |

Average FPS rose on each course. Ember's slow frames remain a problem. Its p95 rose 22.5 ms in this pair. In a separate 0.5.1 run the three averages were 15.4, 13.7 and 10.4 FPS and p95 values were 137.7, 149.9 and 232.1 ms. This variability warrants repeated hardware traces. A separate Auto run hit a 2.45 s stall on Prism and switched renderers during the run. Capture the switch in a dedicated trace before attributing the stall to a particular pass. **Consistent 60 FPS is unverified.**

In a separate development check, 13 fixed camera views across the three courses showed mean absolute channel differences under 0.5 on a 0–255 scale per view. The images still differ in some details. Check distant kit details, sky edges and airborne shadows in motion on a target display.

Headless Chromium 149 on Linux, SwiftShader software WebGL 2, 1280 × 720, pixel ratio 1. The test starts Race with five rivals and the normal interface. It measures 12 seconds of hands-off riding after the countdown. The earlier build had its adaptive quality setter disabled for this comparison. Each course remained in 3D at the same drawing-buffer size throughout. This covers the crowded start and the first fork approach. Different frame schedules can produce slightly different travel distances.

The benchmark measures the interval between successive calls to draw the course. It can see the effects of a backed-up graphics queue, but it cannot tell whether every frame was presented to the display. The draw submission number measures time inside the JavaScript draw function and can include driver waits. Neither number isolates GPU execution. Compare traces on the same machine and report the actual renderer. The software results do not establish a hardware frame rate.

### Reproduce the test

The game has no new runtime dependencies. To run the optional browser benchmark locally with Node 22.13 or newer, use a development checkout and install Playwright there.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
npm run benchmark:browser
HEADED=1 WIDTH=1920 SECONDS_PER_RUN=70 npm run benchmark:browser
GRAPHICS=auto HEADED=1 SECONDS_PER_RUN=70 npm run benchmark:browser
```

The script serves the checkout on loopback and launches a fresh browser with separate storage. It defaults to full 3D. The other GRAPHICS values are 3d, auto and classic. WIDTH sets a 16∶9 viewport. The drawing buffer can be smaller due to the game's existing pixel ceiling. Set CHROMIUM_PATH to use an installed Chromium executable. SOFTWARE_GL=1 requests SwiftShader for a software comparison. Check the reported device before comparing runs.

For hardware acceptance, repeat each course at least three times, including a cold load and a restart. Manually test both branches, the tunnel, ghost playback, landing spray and touch controls. Log the display refresh rate, device, resolution, 95th and 99th percentiles, longest frame, intervals above 25 ms and any quality switches. For a 60 Hz target, look for intervals clustered near 16.67 ms with no recurring missed refreshes. Inspect dropped and partially presented frames in a browser trace. Test Auto separately because it can lower detail or change renderer. In-game counters reset at a renderer switch, while the browser script retains the transition.

### Which tools would help?

| Tool | First question for Driftline | How to use it |
| --- | --- | --- |
| [Chrome DevTools Performance](https://developer.chrome.com/docs/devtools/performance/reference) | Did the browser display the frame on time? | Record the first jump and a fork. Compare the Frames track to script, paint and compositor activity. |
| [Spector.js](https://github.com/BabylonJS/Spector.js) | Which WebGL passes still submit unnecessary work? | Capture one frame at the start and one at night on Prism. Inspect draw calls, shadow receivers, texture bindings and overdraw. Time normal play with capture disabled. |
| [stats-gl](https://github.com/RenaudRohlinger/stats-gl) | Is the CPU waiting on rendering? | Use a developer-only overlay for CPU and GPU timings when timer queries are supported. Missing GPU samples are unknown. |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) | Will denser authored mountain props fit the budget? | Test vertex reuse, fetch order and overdraw at asset build time if static meshes become a bottleneck. The regular snow grid already has predictable indices. |

Start with a browser trace and a frame capture on the target GPU. None of these tools needs to run in the shipped game.
