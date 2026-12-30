# PeakShredX launch review

**0.44.0 · 29 December 2026**

**Decision** Keep the browser playtest and desktop ZIP available to the test group. Schedule a wider solo release after the device checks below. Keep multiplayer in private rooms.

The most important question for the next playtest is whether players understand why they missed a line and try it again. There is already enough terrain for that test. A new mountain can wait.

## What broke and what changed

| Priority | Failure or risk | Change in this build | How to check it |
| --- | --- | --- | --- |
| High | Two functions in the same scope used the name `ratings`. Gear inspection could open the tour sheet. | Separate gear stat rendering and a check for duplicate handlers. | Switch between jackets and boards, check the three meters, then go back and enter World Tour. |
| High | A course record could overwrite unrelated profile fields on selection. | Read only valid times, scores and ordered splits. Keep existing save keys. | Try a record with bad splits and an unrelated rider field. Change course and reload. |
| High | A disconnected touch could leave steering highlighted. Phone riders had to lift to change direction. | Timestamp edge pressure, neutral, release and cancellation at physics boundaries. Preserve deliberate short taps. Reset on blur and visibility changes. | Hold Grab, slide from left to right, interrupt with Home, return and resume. Check for a stuck edge or extra spin. |
| High | An untouched finish could enter Cup or story result handling. | Stop idle rounds before standings, win counts or rivalry updates. | Leave the controller alone through a round. Check Retry and confirm unchanged progress. |
| High | The menu could retain a second large WebGL scene during a run. Context loss could save Classic as the player's preference. | Limit compact previews to 650,000 pixels per layer and about 30 updates per second. Release hidden scenes on compact transitions. Keep graphics fallback local to the session. | Repeat menu, course, race and Locker transitions. Check memory and restore a backgrounded tab. |
| Medium | The first rider thumbnails could be blank while larger art loaded. Champion markers obscured faces. | One 141,374 byte atlas replaces 1,118,088 bytes of high-priority portrait requests. Larger views retain their art. Champion stars use an outline. | Check eight portraits on a cold load. Verify a Cup winner and a locked rider separately. |
| Medium | The phone roster squeezed eight faces into one row. During big air the HUD covered the rider on short displays. | Two rows on small portrait screens. Compact air readout keeps landing time beside the rider. | Inspect a grab, lane choice and retry at 320 × 568. |
| Medium | Next line skipped Super Session and opened on an advanced drill. A zero-point clear looked unfinished. | One ordered list across all 101 course drills. Count clears independently of score. Highlight unfinished skills and offer the next after success. | Finish a late drill first. Verify the list wraps to an uncleared line, then recommends Trick Run at completion. |
| Medium | A returning player could see a basic stage goal after earning a higher medal. | Show the same next medal in the event card and briefing. A Diamond run sets a personal best to chase. | Retry after each rating. Compare targets and confirm existing rewards survive a worse run. |

## What the runs show

The code suite passed 321 tests. A separate mastery run reached Diamond in all 120 event combinations across eight riders, five rivals and three events, reloading serialized progress between events. That confirms reachability with precise inputs. Human difficulty remains an open question.

The 136 scripted comparisons across all seven mountains produced identical output to 0.43. They exercise the simulation, with additional tests for the new touch input. They do not measure player enjoyment. All 28 coast runs scored zero. The seven hands-off race finishes placed fourth or fifth. Precisely timed grabs beat repeated taps on every mountain.

| Course | Repeated taps | Timed grabs | Gate route | Cutback route |
| --- | ---: | ---: | ---: | ---: |
| Kestrel Ridge | 12,410 | 76,000 | 164.03 s | 160.23 s |
| Ember Canyon | 13,300 | 55,760 | 163.52 s | 160.82 s |
| Prism Heights | 15,980 | 91,800 | 164.66 s | 161.62 s |
| Whiteout Pass | 12,800 | 92,430 | 165.30 s | 162.61 s |
| Talgar Lights | 17,830 | 84,840 | 165.90 s | 161.74 s |
| Everest Icefall | 13,200 | 56,160 | 161.71 s | 159.49 s |
| Saffron Rift | 13,040 | 82,030 | 165.75 s | 161.86 s |

**Keep the payoff for line choice.** Nova's scripted Cutback beat the gate route by 2.22 to 4.16 seconds. In World Tour all eight riders using the same straight boost and grab strategy lost the final duel by 4 to 6 m. That is a useful skill check. If first-time riders cannot explain their loss, point them to the last missed gate before adjusting Kai's pace.

**Watch for a dominant strategy.** Kestrel's timed grabs alone beat the 45,000 Gold threshold. Measure how many attempts real players need for Gold, Platinum and Diamond before changing the targets. A second fast strategy should require a different skill, such as holding a tighter edge through the last gates.

## Performance evidence

Three independent CPU runs of `node scripts/benchmark.js --carve`, with 324 samples per course per run. Each sample covers two physics ticks and one scene update at a nominal 1080p. The first column is the range of the three 95th percentiles. The second counts individual samples above 16.67 ms across 972 samples for each course.

| Course | CPU p95 range | Over budget | Largest sample |
| --- | ---: | ---: | ---: |
| Kestrel Ridge | 2.10–4.22 ms | 2 | 72.74 ms |
| Ember Canyon | 1.78–2.21 ms | 0 | 12.10 ms |
| Prism Heights | 1.63–2.01 ms | 1 | 18.57 ms |
| Whiteout Pass | 1.20–1.70 ms | 0 | 11.58 ms |
| Talgar Lights | 1.17–1.73 ms | 0 | 7.94 ms |
| Everest Icefall | 1.81–3.13 ms | 10 | 37.38 ms |
| Saffron Rift | 1.43–1.92 ms | 1 | 16.89 ms |

**14 of 6,804 samples exceeded 16.67 ms.** The three passes had 13, 1 and 0 such samples. The spikes varied on repetition. Capture a browser trace around the opening Kestrel jump and Everest landing before attributing a cause. These timings exclude GPU work, browser layout, audio and display. They cannot establish 60 FPS.

The Chrome preview showed all eight home portraits and working Locker stats. Whiteout Pass ran through Edge Control and Big Air. At 320 × 568 a landed Indy scored 1,540 and correctly missed the lane objective. Checked 390 × 844, 844 × 390 and desktop layouts too. These were sized browser views with a mouse and keyboard. Actual phone touch, heat, safe areas and installed mode still need device tests.

## Decisions for a 2027 release

- Keep the 120 Hz simulation, WebGL 2 and Classic fallback. [WebGPU support](https://web.dev/blog/webgpu-supported-major-browsers) makes it worth prototyping later. First measure camera, materials and device coverage on the existing renderer. [WebGL guidance](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_best_practices) informed the memory limits on hidden and preview canvases.
- Use the existing art at full size where players inspect boards and clothing. Load the small atlas for lists. Stop speculative downloads for three unrelated backdrops and request only the chosen lighting in Classic. See [Poki's browser game development notes](https://poki.com/blog/building-web-browser-games-2026).
- Keep touch continuous across the neutral zone. Treat [pointer cancellation](https://developer.mozilla.org/en-US/docs/Web/API/Element/pointercancel_event) and [page visibility](https://developer.mozilla.org/en-US/docs/Web/API/Document/visibilitychange_event) as normal events. Keyboard and gamepad users keep their existing controls.
- Prefer playable drills and one actionable correction after a miss. Keep direct access to any drill for returning players. See [Xbox accessibility guidance on tutorials](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/109).
- Include [install metadata](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable) and icons. The signed-in site remains network dependent. No worker caches authenticated pages or room responses. The ZIP is the separate desktop option. File saves and hosted progress live separately.

## Three-day release plan

1. **Day one · Device performance.** Record renderer, average FPS, p95 and stalls above 25 ms in Auto and Full on integrated graphics and a gaming desktop. Test iPhone Safari and Android Chrome on real phones for 15 minutes. Include portrait, landscape, quick retries, a background interruption and audio resume. Target 60 FPS on desktop and stable 30 or better on the slower phone. Investigate repeated 50 ms stalls or a black canvas before widening access.
2. **Day two · Progression and controls.** Ask five new players to choose a rider, complete a drill, earn Northstar, equip it and find the next medal without coaching. Target four independent completions out of five. Observe first-run confusion, excessive accidental spins and reasons for replay. Reload after a reward and a saved Cup round. Test reduced motion, muted play, remapped controls, a disconnected pad and a second browser tab.
3. **Day three · Distribution rehearsal.** Open the extracted ZIP on Windows and macOS. Check a cold hosted start, home-screen launch, new and returning profiles, and a rollback to the previous site version. Review attribution and distribution permissions for each asset and account for the bundled engine and font notices. Test a six-person room with one disconnect. Room updates are bounded but come from clients. Keep competitive rankings private until server-verified results exist.

## Repeatable checks

Use Node 22.13 or newer. Run `npm run check`, `node scripts/qa/line-review.cjs`, `node scripts/qa/line-review.cjs --diamond` and `node scripts/benchmark.js --carve`. Run `python3 scripts/package-desktop.py` for the desktop archive. The packager checks each direct script, style and image reference plus archive integrity. It includes local audio assets, font and code notices, and excludes room server code. The extracted simulation reached the finish of every practice line. This is a traversal check, independent of earning the objectives.
