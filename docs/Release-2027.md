# SkyShredX 2027 release checklist

Version 0.12.0 is a desktop-first browser prototype. See the [current release review](Desktop-Review.md) for measured results and blockers. A 2027 launch is a target. The following are proposed tests for deciding whether to expand beyond a private playtest.

## What a player can test today

1. Start a Race with the default controls. Take the middle ramp, tap Trick in the air, then tap again when the switch prompt appears. On the next run, compare the blue pad route with the center ramp.
2. Open the mountain selector and try Press to air. Record missed presses, late exits and how often the rider retries without prompting. Try one failed attempt in Manual to see whether the feedback explains the mistake.
3. Complete Summit Tour. Check that the second stage retains speed and boost, the score reflects the first stage, each objective pays once and the final total equals all four stage scores.
4. Turn off audio and enable reduced motion. Verify that trick timing, route markers, the press lock and the result are understandable. Repeat using only the keyboard, then one gamepad, then a touch device.
5. Host a six-player session across separate devices. Compare the finish order and check how other riders move during network delays.
6. Practice both sides of each fork. Check that the board tracks the slope, the landing cue matches touchdown and neither branch snaps sideways at the merge. Compare the route map after practice, an abandoned run and a full finish.
7. Save a Peak Cup round, reload, switch riders and switch back. Retry a round before accepting it. Verify one points award per saved round and the final standings after eight events.
8. Test **3D · Full quality** and **Auto** separately with **Show frame rate** enabled. See the [browser benchmark](Performance-and-Replay.md#browser-test). Record the device, browser, resolution, renderer, average FPS and p95 frame time on each mountain. Include a cold start, a full field of rivals, a ghost, both forks and repeated restarts. Check for stalls on a renderer change separately because it resets the report.

9. Check the [weather and gap tests](Course-Rendering.md) on all four mountains. Look for a clear forecast on the smallest supported phone, visible flags in the blizzard and enough time to link Icefall to Last Light.

## Proposed milestones

| Window | Work | Evidence before moving on |
| --- | --- | --- |
| Q1 2027 | Test a single mountain with first-time players and experienced riders. Include people who use alternative controls or motion settings. | Observe the first unassisted trick, the first deliberate line change and voluntary retries. Ask what prompted the second run or made someone stop. |
| Q2 2027 | Profile representative laptops, desktops and phones. Rework jumps and rail approaches with high miss rates. | Record median and 95th-percentile frame times, input latency, course changes, first-load time and memory after ten retries. Target 60 fps on the primary hardware tier and a consistent 30 fps on the fallback tier. |
| Q3 2027 | Test full tours, recovery after interruptions, controller reconnects and private races under network delay. Review originality, asset provenance, audio rights and distribution requirements. | Save reproducible issue reports, restore existing local records across an upgrade, compare finish orders on all six devices and document outstanding platform gaps. |
| Q4 2027 | Decide launch scope from the test results. Rehearse release and rollback. | Publish supported devices, known limitations and a tested recovery procedure. Keep competitive rankings out of scope until results can be independently validated. |

## Reproducible developer checks

Run `npm run check`, `npm run balance` and `npm run benchmark` with Node 22.13 or later. The benchmark measures simulation and scene updates on the CPU. The rendering smoke test uses the real Three.js scene graph with a stand-in renderer. It checks scene construction, matrices and object counts. Verify shaders, image quality and frame pacing in a real browser. See [the strategy comparison](Gameplay-and-UI.md) for the exact inputs.

The game keeps records on the player's device. Collect playtest notes with consent. Avoid inferring player enjoyment from automated scores.
