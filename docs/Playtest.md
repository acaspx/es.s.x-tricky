# Playtest log · 0.52.0

[Home](../README.md) · [Development guide](Development.md) · [Release notes](Release-Notes.md)

## On edge · 0.52.0

- Inspect all eight riders in Jackets, then switch to Boots for the strap and sole. Check both stances during turns and a one-foot kick. Compare the broad shoulders on Monk and Dom with the narrower cuts on Nova, Yuna and Elise.
- Check the crest, PSX outline, main lettering and boot close-up at game size. Look down the centre of the Whiteout start and verify the ramp clears the new stands.
- The automated suite passed 349 tests, including 2,728 poses, both course renderers, 84 routes, 126 ghost challenges and 39,354 rail contacts. Four new tests cover the header bounds, planted feet and strap geometry, hip motion and venue placement.
- The [graphics measurements](Graphics.md) cover all seven courses. Desktop and phone presentation timing still needs a physical device check.

## Over the top · 0.51.0

- Exercise both levels on seven courses. Check the overlap, wind cover, roof takeoff, landing and underpass clearance at six offsets and two approach speeds. Include the preceding rail exit in Ember Canyon.
- Check eight riders against each of the three final boards. Cycle Kenneth and Cosmo on Boards, Jackets, Boots and Moves. Verify stable panel size and no overlap on small screens.
- Open a fresh game with sound on. If autoplay is blocked, interact once. Return from the Locker and a race, then reload. Only a fresh launch should greet you again. Check mute and Voice level zero separately.

## Launch rails · 0.50.0

All 342 automated tests passed. The control checks cover tapping Trick on snow, holding it into flight, pressing the rail combo in both orders, releasing it without a jump, and popping on a fresh Jump input in Assisted, Manual and Pro.

All 168 simulated launch exits landed cleanly in Assisted. The test covered three rails per course across the seven mountains, regular and goofy stance, entry speeds of 24 and 44 m/s, and both automatic launches and timed pops. Each timed pop added more than 2 m/s to launch speed. The suit checks exercised 2,728 poses including the transition between Bluntslide and Crossbow.

Counting stock full-detail scene meshes before batching across all eight playable riders, the total fell from 1,449 to 799 parts and from 304,700 to 194,016 triangles. These counts measure model complexity. Real-device frame pacing and touch feel still need a hardware pass.

## Mountain Radio · 0.49.0

All 338 automated tests passed. The new cases cover the win call on seven mountains, music trims, failed and superseded streams, the results fade on retry and native volume changes in the desktop download. See the [audio report](Mountain-Radio.md) for offline listening checks, measurements and the hardware checks that remain.

## Edge tracks · 0.48.0

**The 60 FPS target remains open.** The 334 automated tests passed. The two full-course projections kept the rider centre in frame for every one of 156,216 sampled frames. The six-rider stress replays passed on all seven courses in both layouts. The [graphics report](Graphics.md) covers triangle counts, timing, texture memory and the limits of those checks.

**Remote Chrome.** These are short requestAnimationFrame samples from the 3D renderer during steering, with a solo rider, no HUD or audio and no automatic fallback. The harness ran each canvas size after warmup, measuring ten intervals when they took more than 1.4 seconds. Each course rendered both layouts without a reported shader failure or WebGL error. Portrait is a 390 × 844 browser canvas in the same remote session. It does not measure a phone GPU.

| Course | 960 × 540 FPS | 390 × 844 FPS |
| --- | ---: | ---: |
| Kestrel Ridge | 1.6 | 1.0 |
| Ember Canyon | 1.0 | 1.8 |
| Prism Heights | 1.0 | 1.0 |
| Whiteout Pass | 1.0 | 1.0 |
| Talgar Lights | 1.1 | 1.0 |
| Everest Icefall | 1.0 | 1.7 |
| Saffron Rift | 1.0 | 1.6 |

The remote browser blocked the follow-up control run. A previous release also exhibited near-one-second blank WebGL intervals, but the cause of this run's low display rate remains unresolved. For hardware sign-off, compare the blank control, Classic and Auto on the same laptop and phone. Use **Settings → Show frame rate** and inspect the paused run's frame intervals during carving, supers and landings. Record the active renderer, buffer size and thermal conditions. The target is a sustained 60 FPS with a 95th percentile near 16.7 ms.

## Camera and materials · 0.47.0

The camera benchmark projected the rider into frame in all 78,108 samples. The worst field-of-view change fell from 6.130° to 0.604° per simulated frame. Whiteout Pass had the largest improvement in pitch. Saffron Rift had a small rise in its peak pitch change and a lower 99th percentile. See the [course table and reproducible commands](Graphics.md). Browser checks covered the two new cliff materials and a Whiteout race. Physical mobile GPU timings remain open.

## Stance and carving · 0.46.0

The same 136 scripted scenarios ran across seven courses on 0.45.0 and 0.46.0. Mean finish time on the 52 drive runs increased from 173.80 to 176.53 seconds. All 28 hands-off runs scored zero. The seven timed and seven cutback runs had zero bails. In a separate timed-grab sweep, all eight riders cleared all seven courses without a bail after adjusting lift on the longest gaps. These checks measure the simulation. They do not measure device frame rates or human difficulty.

The stance tests compare the same inputs in both stances, boot positions against binding geometry, face orientation on instanced meshes and playback of a real 0.45.0 sprint. The browser preview retained Goofy after a reload. Reward layouts were checked with sample results at 390 and 812 pixels wide.

## Tour ratings · 0.42.0

**Balance** — All eight riders cleared all three Platinum targets against all five tour rivals with scripted Assisted controls. Across the 40 combinations, the slowest winning qualifier on the gate line was 2:44.73, the lowest Jam score on the trick line was 139,210 and the narrowest winning duel on the cutback was 87 m. These are feasibility checks. Human Platinum completion rates still need playtesting.

**Progression** — The browser check used a separate completed Nova profile. The ratings menu showed her three medals and changed the retry button and target when selecting Jam. A new full tour introduced Sol. Reloading kept Sol and the correct resume point. An independent duel opened against Sol. The automated checks cover duplicate finishes, missed goals, returning riders, legacy saves and the wrap back to Kai.

**Next playtest** — Watch where first-time riders miss the cutback and whether they understand the time and margin must come from the same duel. Try a personal ghost as an optional way to learn a faster line.

## PeakShredX · 0.41.0

**Movement.** All 136 scripted runs across seven courses produced the same result data as 0.40.0. The rider lowers their shoulders and sweeps their arms back as boost builds. Edge pressure and braking ease out the pose. Local tests exercise all 56 rider and course combinations, the free boost timer, recovery after release, reduced motion and both drawing paths. The 3D wake shares the trick trail buffer and reserves 64 vertices.

**Listening.** Checked the 43 new calls after splitting and leveling, removed two audible counts and aligned captions with the takes. The radio host gives guidance. A second voice covers events, Kai and rider highlights. Following a landing, the reaction waits for a rider cheer and expires at 2.45 seconds, the next jump or a fall. Combo tier calls take priority. General reactions still include earlier recordings.

**Design references.** The [SSX Tricky review](https://gamefaqs.gamespot.com/ps2/469884-ssx-tricky/reviews/34729) and [SSX 3 radio retrospective](https://www.nme.com/features/ssx-3s-vibes-are-the-reason-we-got-burnout-paradise-and-forza-horizon-3015507) informed the split between hype and mountain guidance. The [Halo Infinite sound team](https://www.halowaypoint.com/news/inside-infinite-march-2021) and [Rocket League mix breakdown](https://www.rocketleague.com/news/under-the-hood--an-inside-look-at-hdr-audio-coming-to-rocket-league?lang=en) informed which sounds get space during a call.

**Browser and performance.** In remote Chrome, checked the header, rider tiles, Boards tab, help, pause and restart. A Whiteout run with Nova showed 11% remaining at 129 km/h while boosting. The wake was faint on pale snow, so the final tuning widens and deepens the colour. The pause display again read **2 FPS** in 3D. This remains unresolved on the remote display. A separate 324-sample stress test per course gave 0.66–2.19 ms at p95 for simulation and scene work, with two frames over 16.67 ms on Ember and one on Everest. This CPU test excludes GPU drawing and display time.

**Next checks.** On a physical GPU, compare Whiteout with Kestrel at the same resolution. Check the gold wake on sunlit snow and salt, then listen for the shift from rail to free boost with music on. Confirm the countdown remains readable at phone width.

## Whiteout Pass · 0.40.0

The [review and test matrix](Whiteout-Review.md) cover all seven courses, stick response, ramp timing, material changes and the remaining display stall. The remote Chrome control reproduced the delay even with one blank WebGL clear. **60 FPS remains an open hardware check.**

## Frame delivery · 0.39.0

**60 FPS remains unverified.** A 60 Hz display has about 16.67 ms per frame. In remote Chrome the median gap was about 1,016 ms even when WebGL only cleared a blank canvas. The controls reproduced a severe stall independently of the physics, audio, menus and course content. They do not distinguish graphics driver delays from browser scheduling or the remote display environment.

### Browser observations

The temporary test page substituted a controlled renderer loop for gameplay. It ran five warm-up draws and 14 measured intervals per course, requestAnimationFrame to requestAnimationFrame, on the same 1280 × 720 canvas at device scale 1. Nova starts the measured section near 153 m with the race pack, holding right for two 120 Hz ticks per draw. Full quality stayed locked. There was no per-frame GPU readback. The tiny control used the same Kestrel scene at 320 × 180. The isolated tests do not include the normal HUD, music or adaptive switching.

| Test | Earlier FPS | New FPS | New median interval (ms) | New mean JS time (ms) |
| --- | ---: | ---: | ---: | ---: |
| Idle callbacks | 60.0 | 56.7 | 16.7 | 0.0 |
| Blank WebGL clear | 1.5 | 1.4 | 1015.6 | 0.3 |
| Classic on Kestrel | 1.8 | 1.0 | 1016.6 | 10.4 |
| Kestrel at 320 × 180 | 1.2 | 0.9 | 1018.5 | 7.9 |
| Kestrel Ridge | 1.2 | 1.0 | 1011.7 | 13.1 |
| Ember Canyon | 1.2 | 1.0 | 1016.0 | 9.1 |
| Prism Heights | 1.3 | 1.0 | 1016.2 | 11.1 |
| Whiteout Pass | 1.1 | 0.7 | 1055.2 | 16.8 |
| Talgar Lights | 1.0 | 1.0 | 1017.1 | 3.8 |
| Everest Icefall | 1.4 | 1.0 | 1016.2 | 5.0 |
| Saffron Rift | 1.0 | 1.2 | 1016.1 | 3.7 |

The short samples show no reliable gain in browser FPS. Reducing Kestrel’s pixel count by 94% did not cure the stall. Whiteout also merits a longer trace on a physical GPU. Its second sample averaged a full frame budget in JS, including any synchronous graphics waits.

### Fixed workload checks

The full race measures two ticks and scene preparation in a matrix-only driver. The stress replay packs six riders into carves, supers and landings. The geometry columns model the average colour pass at 13 m intervals across 3,115 positions. CPU measurements exclude rasterization and cannot predict display FPS.

| Course | Earlier triangles | New triangles | Earlier race p95 (ms) | New race p95 (ms) | New stress p95 (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Kestrel Ridge | 77,186 | 74,193 | 0.577 | 0.571 | 4.527 |
| Ember Canyon | 74,411 | 71,708 | 0.539 | 0.463 | 1.401 |
| Prism Heights | 73,512 | 71,520 | 0.445 | 0.386 | 1.013 |
| Whiteout Pass | 71,071 | 68,643 | 0.405 | 0.411 | 1.125 |
| Talgar Lights | 77,392 | 74,155 | 0.487 | 0.417 | 1.076 |
| Everest Icefall | 72,328 | 69,820 | 0.438 | 0.424 | 0.939 |
| Saffron Rift | 63,500 | 61,557 | 0.460 | 0.579 | 0.941 |

Five of 76,525 race samples and two of 2,268 stress samples exceeded 16.67 ms. Some per-course timings increased. Repeat runs under controlled load before attributing small differences to the code.

### Decisions and checks

- A 32-tick cap could advance only 267 ms at 2 FPS. Retain a short backlog, budget recovery from measured tick cost, and replay inputs at their original boundaries. Tests on all seven courses match final position, velocity, lean, score and simulation time at 1, 2, 30, 60 and 144 Hz and mixed intervals. This cannot show intermediate poses a stalled display misses.
- Keep static geometry resident. A trial that repacked visible indices requested 253 KiB per frame on Kestrel in the six-rider stress run. Trimming the ends of static ranges used about 84 KiB. Checks cover skipped snow triangles, material data, and unchanged positions and normals at rounded boot seams.
- Crop the offline rider’s shadow area from 16 m square to 8 m square. Full uses 768 × 768 instead of 1536 × 1536, retaining 96 texels per metre. Keep the full area for online riders. Camera resolution, antialiasing, weather, textures and draw distance are unchanged.
- All 136 scripted route and scoring checks matched the previous build byte for byte.

### Next validation

Use the [development checks](Development.md#checking-frame-delivery-in-0390) on a hardware-accelerated 60 Hz display. Compare three runs per course at fixed dimensions. Record renderer, resolution, p95 frame interval, frames over 25 ms, and carving and landing timings. Prioritize Whiteout and compare it with the same browser’s idle and blank canvas controls before changing any art settings.

## Over the lip · 0.38.0

The [SSX 3 controls](https://gamegear.net/media/canonical/console/ps2/manual/ssx-3-usa__19677.pdf#page=8) and the [SSX Tricky course guide](https://gamefaqs.gamespot.com/gamecube/529307-ssx-tricky/faqs/14936) informed two decisions. Give the rider a reason to prepare the jump early, and frame the next choice with terrain. The reference shots showed how a striped bank reads from below and how a crest can hide the landing until takeoff.

| Finding | Decision and check |
| --- | --- |
| Direction changes looked stiff. | Track edge load separately from speed, carry it into the knees and inside hand, and smooth the camera independently of the board. Test both wall directions with and without a speed check. |
| A buffered jump could get full credit before the stripe. | Record the actual release distance. Compare releases 7 m and 1.3 m before each lip. All 35 timed jumps gained height and flight time, with no falls. Preserve the automatic preload for a queued signature. |
| The new trajectory landed beyond the last fork on Prism. | Keep a level bypass beside Tower District. Limit the pull onto the gold rail at racing speed. Check the branch from both the start and practice. |
| The first violet gate on Everest came too soon after landing. | Move it 8 m downhill. The new line leaves 54 m to cross to the other gate. |
| Music vanished at the apex. | The old mixer deliberately muted the track. Keep at least 90% of the same ground mix in the jump envelope. Check takeoff and landing with and without shade, separate from speech and user volume. |

### Route checks

Run `node scripts/qa/line-review.cjs` to repeat the 136 scripted runs. These times use the same rider and assisted controls. They compare routes and do not predict a human finish time.

| Mountain | Tuck and boost (s) | Gates (s) | Gates plus Cutback (s) |
| --- | ---: | ---: | ---: |
| Kestrel Ridge | 172.90 | 164.03 | 160.23 |
| Ember Canyon | 176.44 | 163.52 | 160.82 |
| Prism Heights | 167.05 | 164.66 | 161.63 |
| Whiteout Pass | 172.43 | 165.29 | 162.61 |
| Talgar Lights | 172.59 | 166.21 | 162.04 |
| Everest Icefall | 169.82 | 161.73 | 159.50 |
| Saffron Rift | 170.91 | 165.77 | 161.87 |

All seven Cutbacks completed without a fall. All 21 hands-off Trick Runs scored zero across Assisted, Manual and Pro.

### Next checks

Compare the first two bends on keyboard, stick and touch at 30 and 60 fps. Check whether new riders find the white stripe without help. Listen for the wind and music balance on phone speakers and headphones. The browser preview ran at 2 fps in 3D, so it was useful for inspecting framing but could not establish smooth playback on player hardware.

## Catch the light · 0.37.0

The goal was to read the next move from the rider and terrain. [FoamPunch’s discussion of Shredders](https://premortem.games/2026/12/02/shredders-shows-that-indie-developers-can-do-realistic-sports-games/) informed the relationship between edge angle, board contact and body lean. [EA’s Season 4 lighting breakdown for skate.](https://www.ea.com/games/skate/skate/news/skate-season-4) showed how changes to sun and shadow can refresh familiar runs. We use fixed light direction for shadow stability, course-specific bounce light and baked shade near obstacles. This is a design target for 2027 based on work available in December 2026.

| Finding | Change and evidence |
| --- | --- |
| A boot carried its binding away on Kickout. | Follow the deck with a separate binding assembly. Check its transform, suit closure and face winding across 2,480 poses on eight riders. |
| Hard cuts between edges and a stiff landing hid the rider’s effort. | Drive hips, wrists and knees from edge load, rail time and impact. Open the camera before touchdown. The 136 scripted runs on seven courses matched the 0.36.0 output byte for byte. |
| The main rider heading competed with the action. | Match the mountain heading scale and reduce the signature label and pose icon. Checked the main menu and Big Air in a browser at Full quality. |
| A 6,200-point Comet Kick earned ICY but the practice goal gave a generic retry. | Recognize the landed trick and tell the player how to reach the alternate lane. Verified feedback with a 2,550-point Indy and checked an empty jump separately. |
| Snow detail could shimmer and a bright aura hid the jacket. | Filter fine relief using the pixel footprint. Move the central pulse behind the rider and stagger the satellites. Both renderers exercised all courses, day and night, tunnels, crowds and landings. |
| The radio could lag a play. | Calibrate every voiced clip. Warm three rank calls, four common reactions and the current course greetings. A late decode populates the cache without starting playback. |
| The middle of a music change lost energy. | Test the sum of squared gains at every step of the equal-power fade for matching source levels. Preserve the previous deck until the incoming track starts. |

### Audio check

We inspected the 63 announcer calls and 13 rider lines. To reproduce the cue tables with FFmpeg and NumPy installed, run `python3 scripts/qa/measure-voices.py`. The script prints values for `src/booth.js` and leaves all media intact. It preserves 24 ms before the first quiet onset and 90 ms after the last one where available. Use [interactive audio scheduling](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/AudioContext) for the running context. Keep the media fallback available for local files and pending loads.

We also measured the first clear signal in 5 ms mono windows at 16 kHz above the greater of 0.00316 or 3.3% of the loudest window’s RMS. Subtracting each safe seek from that onset gives these medians.

| Voice | Original lead | Lead after seek |
| --- | ---: | ---: |
| Announcer | 175 ms | 34 ms |
| Rider | 105 ms | 37 ms |

This measures the source material. A physical device test still needs to include scheduling, output hardware, Bluetooth and cold downloads. The browser check covered Test Radio, Test Rider, captions and a ranked landing. Automated tests exercise interruption, late decodes and gain envelopes.

### Next checks

1. Capture input to speaker time on wired and Bluetooth outputs, both cold and after a restart. Compare the first and second ICY call.
2. Run the new art on an integrated GPU and a phone. Track 95th percentile frame time on a crowded start and at an ice tunnel exit.
3. Ask first-time players to describe what earned a lane and to point out a landing target before touchdown.

## Air links · 0.36.0

The [SSX 3 manual](https://db.hfsplay.fr/files/2019/09/04/SSX_3_SFCIfyj.pdf#page=7) and [SSX Tricky manual](https://manualzz.com/doc/22380004/ea-sports-ssx-tricky-video-game-user-manual) describe holding a grab, modifying it in flight and preparing the board for landing. In SkyShredX, a player can keep Jump held while swapping the other button. The rider catches the board between holds. A short automatic recovery protects the final approach, and rotation timing still matters.

| Decision | Check |
| --- | --- |
| Keep Assisted taps and let a long press take control. | A tap continues the assisted move. A sustained hold releases the hand on button-up. |
| Count each grip once in the air and pay at contact. | The two orders land across seven courses, eight riders and three schemes. All 336 scripted approaches passed. A third switch adds nothing. A late failed flip loses the points. |
| Make PEAK reachable without a full meter. | In an unmodified Kestrel Trick Run, a long gap reset the chain. Kickout, Kickout into Backdraft, then Backdraft reached 10,160 on the next chain. |
| Show the board base and keep the active grip pinned. | Checked Nova, Kenneth and Cosmo in the 3D picker. The shared rig test checks the hand targets and standing pose of all eight riders. |
| Keep the landing clear. | Browser play exposed a redundant grab prompt and a Classic badge close to the boots. Completed links now prompt recovery or a carve. Classic has a smaller badge. |
| Preserve speed and progress. | The 136 reference runs matched 0.35.0. The new [air link tests](../test/air-links.test.js) cover challenge playback, old ghosts, accidental boost, repeats and short holds. |

The browser check used a keyboard. Two-thumb comfort, controller ergonomics and input latency on physical devices still need human testing.

## What changed on the snow · 0.35.0

A clean Cutback won the scripted race on all seven courses. Talgar Lights showed why the choice matters. Nova took second using the low gates, then first after adding Blue Traverse. All seven Cutback runs finished with no bails.

| Course | No steering | Low gates | Gates + Cutback | Time saved vs no steering | Practice line |
|---|---:|---:|---:|---:|---|
| Kestrel Ridge | 174.87 | 167.61 | 163.33 | 11.54 | Fir Switch |
| Ember Canyon | 176.77 | 167.39 | 164.08 | 12.69 | Copper Hook |
| Prism Heights | 173.96 | 166.11 | 162.81 | 11.15 | Neon Cross |
| Whiteout Pass | 172.20 | 167.99 | 165.30 | 6.90 | Frost Hook |
| Talgar Lights | 172.90 | 168.70 | 163.81 | 9.09 | Blue Traverse |
| Everest Icefall | 170.83 | 164.67 | 161.90 | 8.93 | Serac Switch |
| Saffron Rift | 173.77 | 168.22 | 164.32 | 9.45 | Dune Slalom |

Times are seconds, rounded to hundredths. These are repeatable controls for Nova in Assisted Quick Race. Every column uses tuck on snow, a held boost button and timed grabs. The middle column also aims at every low gate. The last route adds the violet crossover and timed rail pop. None of these columns is a hands-off run. The tests isolate route choices with idealized timing. They cannot predict human win rates or controller latency.

## Decision log

| 0.34.0 finding | Decision | 0.35.0 check |
|---|---|---|
| The board kept sliding after release. | Ease in to a countersteer and unload the edge more quickly on snow. Preserve weaker grip on ice. | From 28 m/s with Nova after 40 ticks of full steer, lateral speed fell below 10% of its 15.2 m/s limit in 18 ticks instead of 22. Reversing crossed neutral in five ticks instead of six. |
| Aiming for the low gates lost time on five courses. | Give extra speed for two centered crossings with steering. Keep the wider blue gate and the high jump for other approaches. | Low gates alone saved 4.20–9.38 s on all seven. High lines still scored higher than low gates in all seven comparisons. |
| Hands-off Trick Runs scored 6,990–13,640 points. | Keep forgiving rail contact, require a deliberate entry or action for credit, and gate automatic objectives. | Zero points in 21 hands-off Trick Runs across Assisted, Manual and Pro. No changes to medal thresholds or previously earned gear. |
| Kai won every same-step finish. | Compare the fraction of the step at which each board crosses. Give exact AI ties to the player. | Tested both orders, a dead heat, multiple finishers, saved centimetre margins and the 30 m medal boundary. |
| The middle stretch lacked a clear route choice. | Put a cross-slope rail line opposite a jump in each park. Reward the switch and pop together. | All 21 combinations of course and control scheme cleared the practice line. Missing a gate or a switch, popping early or riding off the end paid no Cutback bonus. |
| Holding the same controls through the chapter earned seven stars for every rider. | Require better riding to win the duel. Leave Kai’s pace and the XP table alone. | The same no-steering script earned five stars and lost the duel for all eight riders. Steered chapter tests still beat Kai with Nova and Dom. |

## Reproduce the checks

Run these from the repository root with Node 22.13 or newer. The optional browser check uses Playwright and Chromium.

```sh
npm run check
npm run --silent review:runs > runs.json
npm run verify:courses
```

The [balance probe](../scripts/qa/line-review.cjs) produces 24 story runs, 105 historical solo comparisons and seven Cutback races. The [handling tests](../test/line-quality.test.js) include missed inputs, a recorded 0.34 sprint, and deliberately close finishes. Practice and challenge times remain on the fixed simulation clock.

## Next playtest

Have a rider learn Air link on touch and another on a gamepad. Count how often they start an extra jump or toggle boost by mistake. Ask them to reverse the order without reopening the guide. Compare the landing cues with and without audio.

1. Start with Fir Switch, repeat it with the tips off, then try Frost Hook. Record whether you saw the second gate in time to turn.
2. Try the last tunnel on a keyboard, stick and touch. Count missed switches separately from missed landings. Check the shortest gold window before narrowing it further.
3. Compare the fastest line against the highest scoring route with human riders. Watch whether one route dominates both. Measure frame intervals and input-to-display delay on actual phones and desktop GPUs.
