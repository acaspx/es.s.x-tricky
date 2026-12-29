# Playtest log · 0.36.0

[Home](../README.md) · [Development guide](Development.md) · [Release notes](Release-Notes.md)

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
