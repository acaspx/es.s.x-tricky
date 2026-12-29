# SkyShredX 0.13 | Desktop control study

## A first lap

Choose **Settings → Controls → Pro** and open **Big Air**. Line up with the center of the ramp. Hold Space or gamepad A for about 0.6 seconds. While crouched, aim right and up. Release Jump at the lip and return to neutral. Watch the shoulders load before the diagonal rotation. Try the same line with just right, then tap left as the first rotation finishes. The second input changes the next rotation. It cannot reverse one already in progress.

Open **Locker → Practice signature** for a full meter. Use Return or RB at the center jump. A long ramp flight with at least 1.78 seconds remaining opens the extended Apex move. After the catch, tap X during the switch cue. A clean landing banks the combo and converts it to speed. Brake to cut the burst. In regular play the cyan meter builds on landed work, independently of the boost reserve.

## What informed the design

| Evidence | Decision for this game |
| --- | --- |
| [SSX 3 manual](https://gamegear.net/media/canonical/console/ps2/manual/ssx-3-usa__19677.pdf#page=8) and [player guide](https://gamefaqs.gamespot.com/ps2/914646-ssx-3/faqs/26460) describe aiming rotations during a charged crouch. | Make a deliberate trade. Manual can still steer while charging. Pro commits to the approach and gives both axes to the trick. Existing momentum and terrain still move the board. |
| [Nintendo Life](https://www.nintendolife.com/reviews/2011/06/ssx_tricky_retro) and [Nintendo World Report](https://nintendoworldreport.com/review/3841/ssx-tricky-gamecube) describe the appeal of personalities, alternate paths, power feedback and speed in Tricky. | Let players see the next landing while a trick pays out. Place distinct landmarks beside the major gaps. Give each rider two recognizable signature poses with equal risk and reward. Make a clean combination useful even in Race. |
| [SSX 3 review](https://www.nintendoworldreport.com/review/4206/ssx-3-gamecube) and [Ubisoft’s landing modes](https://www.ubisoft.com/en-ca/help/riders-republic/gameplay/article/landing-modes-in-riders-republic/000098980) informed the balance between freedom and assistance. | Keep Assisted as the starting point. Teach timing on short sections with a quick retry. Preserve real wipeouts on late Manual and Pro flips. |
| [Insomniac’s traversal talk](https://gdcvault.com/play/1026084/Concrete-Jungle-Gym-Building-Traversal) and [Valve’s illustrative rendering paper](https://cdn.steamstatic.com/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf#page=2) connect motion, composition and silhouette. | Show windup, shoulder twist, trailing fabric and a readable catch. Use edge light and lens reflections to separate riders from bright snow and dark scenery. Keep the camera framing wide enough for the board at full extension. |
| [Epic’s profiling guidance](https://dev.epicgames.com/documentation/unreal-engine/introduction-to-performance-profiling-and-configuration-in-unreal-engine) separates frame costs. | Measure simulation and scene updates, browser submission and actual presentation intervals separately. Break out big air and signature frames. |

All timing values below are tuning choices for SkyShredX. They are independent of the original games’ code. The linked YouTube clips were unavailable for direct frame analysis.

## Response on snow

The test starts with lateral velocity +15.2 m/s, commands full left and counts 120 Hz ticks until velocity changes sign. The old response is retained for older challenge playback. The figures measure simulated board motion. Controller scanning, display latency and rendering are separate.

| Rider | Previous | Current |
| --- | ---: | ---: |
| Nova | 66.7 ms | 41.7 ms |
| Jett | 66.7 ms | 41.7 ms |
| Mika | 50.0 ms | 33.3 ms |
| Rook | 83.3 ms | 50.0 ms |
| Vesper | 58.3 ms | 41.7 ms |

Opposite edge response is 1.65× while velocity has the wrong sign. Neutral damping is 1.33×. Maximum carve speed stays the same. The last horizontal key pressed wins until released. Releasing an alias while the same action is still held leaves that action active.

Keyboard events are applied in time order. Gamepads are polled once per frame. A sampled tap survives frames containing zero ticks. A tap entirely between gamepad polls is unobservable. A stick must cross 0.35 after dead-zone adjustment to commit to a rotation, then fall below 0.27 to disengage. Trigger thresholds are 0.32 and 0.24. A tiny ground correction can still steer without initiating an airborne spin.

- A short neutral interval up to 120 ms before release retains the windup. Live commands in the air take priority.
- Releasing a charged jump up to 140 ms before reaching an aligned ramp can carry it to the lip. A Manual or Pro release within 105 ms of touchdown can buffer the next jump through compression.
- A fresh directional tap during the last 90 ms of a turn can queue the next turn. Grip selection and landing commands have priority. The board settles into a legal catch without changing the scoring test for an incomplete flip.
- The frame loop runs at most 12 physics ticks per callback. Offline backlog is capped at one second. A long stall can still slow play. Online time follows the room clock. Version 5 challenge links carry the control choice and move variation.

Run `node --test test/controls.test.js`. A scripted four-second Pro line compares all 480 simulation states at 60, 90, 120, 144 and 240 Hz with and without a 500 ms interruption. The comparison covers position, speed, height, rotations and score. Identical eventual state cannot eliminate a visible freeze during a real stall.

## Does timing pay?

Run `npm run balance`. These are Nova’s scripted Assisted Trick Run scores. The time gain compares the same two input patterns in a separate Race. The first two strategies use no steering. The third recenters and uses signatures, tweaks and corks where available.

| Course | Takeoff tap | Timed switch | Race gain | Center combo | Best Cup rival | Gold / Platinum |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Kestrel Ridge | 12,840 | 56,820 | 4.57 s | 67,840 | 36,500 | 25,000 / 70,000 |
| Ember Canyon | 9,670 | 21,810 | 3.02 s | 47,030 | 27,500 | 20,000 / 42,000 |
| Prism Heights | 16,090 | 61,190 | 5.49 s | 69,100 | 48,500 | 32,000 / 78,000 |
| Whiteout Pass | 8,830 | 23,870 | 2.41 s | 73,980 | 32,500 | 23,000 / 46,000 |

A timed switch wins two of four Cup score matchups. The more involved center line beats all four. No tested fixed tap rhythm in the regression suite reaches gold. Human testing should check whether the switch cue is easy enough to read on Ember and Whiteout and whether the first two platinum targets are reachable by exploring alternate lines.

## Six-rider performance

`npm run stress` advances six riders together through the same jump, lane choice, signature, tweak and cork. The results below give the range of p95 CPU time across three launches per build, 324 samples per course per launch. A sample covers two simulation ticks and one scene update with a stand-in renderer. The ranges overlap, and Whiteout’s tail was variable. No consistent CPU speedup was established.

| Course | 0.12 CPU p95 | 0.13 CPU p95 | Full 3D browser JS p95 | Mean draws / triangles |
| --- | ---: | ---: | ---: | ---: |
| Kestrel | 1.60–2.05 ms | 1.45–2.08 ms | 15.2 ms | 35 / 113,673 |
| Ember | 0.78–1.21 ms | 0.82–1.56 ms | 13.3 ms | 35 / 105,605 |
| Prism | 1.08–1.26 ms | 0.93–1.19 ms | 19.8 ms | 36 / 104,927 |
| Whiteout | 1.40–1.53 ms | 0.94–2.18 ms | 26.4 ms | 33 / 99,621 |

The browser columns use the revised rendering path before the last input and scoring changes. Full 3D at 1920×1080, antialiasing, prize gear and alternate signatures. The stress page sampled every ninth tick, 72 frames per course. All 24 riders completed the sequence. The automated tests also compare both move sets over all 48 rider runs.

**60 FPS remains unverified.** All 288 measured intervals exceeded 25 ms. The cloud browser delivered about one frame per second even in a separate empty WebGL clear test. A full 16.67 ms budget cannot be inferred from these browser numbers. This build moves weather animation to the GPU, bounds shadow updates and simplifies only small distant opponent geometry. Full quality keeps its resolution and antialiasing policy.

### Desktop release check

1. Run `npm run stress:browser` and serve the repository root locally with `python3 -m http.server 8000 --bind 127.0.0.1`. Open `http://127.0.0.1:8000/desktop-stress.html?width=1920&ticks=2&runs=3&gear=prizes` on a physical desktop with a 60 Hz display. Keep the tab foregrounded. Repeat without the gear option.
2. Measure ordinary racing, big air and signature p95 separately with the in-game frame counter. Check late frames over 25 ms and inspect stalls in a browser performance trace. Repeat at native 1440p, then on integrated graphics. Retain Full quality for comparable captures.
3. With a physical pad, compare Manual and Pro in alternating order. Repeat the center jump ten times each. Count missed lips, extra rotations, clean landings and unintended brakes. Record the first visible movement with a high-speed camera to measure end-to-end latency.
4. Run a real six-client race under varying delay and dropout. Simulated loss is covered in the suite. Concurrent save checks are best effort across tabs. Avoid treating the local profile as a transactional online inventory.
