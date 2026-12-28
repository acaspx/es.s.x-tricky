# Why would someone ride the same mountain twice?

Driftline 0.5 · Gameplay and interface study

A rider who misses a rail should be able to say **“Next time, I’ll take the left ramp and save my boost.”** That is a useful design test. It requires visible alternatives, enough control to choose one, a legible consequence and a quick way back. Three more menus or a bigger score counter cannot do that work.

## What EA built

### The original feel came from iteration

The [Wireframe oral history, pp. 71–74](https://www.mclibre.org/descargar/docs/revistas/wireframe/wireframe-50-en-202105.pdf#page=72) separates the original SSX experiments from work on Tricky. The starting point was Boardercross, a sport with opponents, jumps and a finish line. The developers also studied arcade games, including WipEout. The first SSX team iterated on how the surface responds and how ground speed rewards airtime. Producer Larry LaPierre describes the problem with simply lowering gravity. The takeoff felt good, but you waited too long to come down. They shaped the jump into a punchy launch, an instant of suspension and a decisive descent.

**Design implication.** The player needs a moment to read the landing and finish a move. Extending the whole flight also changes horizontal range and which routes are possible. In [ride.js](../src/ride.js), Driftline calculates a ballistic flight duration then smoothly remaps time inside that interval for big jumps. The endpoints stay fixed. Steering committed in the air starts rotations. Residual momentum and bends still move the board across the slope. Set the line on the approach. An early assisted tap within 140 ms of an aligned ramp now carries onto it. Manual players can charge and release in the last 2.7 m for a bonus.

### The sequel made the same hill social

[Wireframe, p. 74](https://www.mclibre.org/descargar/docs/revistas/wireframe/wireframe-50-en-202105.pdf#page=74) describes the short follow-up cycle, new courses, voice talent and rivalries. The team could build on a working foundation. The opening drop in Garibaldi let players perform almost immediately. The continuous courses discussed later in the article belong to SSX 3. [GameCube credits](https://www.mobygames.com/game/5327/ssx-tricky/credits/gamecube/) identify distinct leads for programming (Bob Silliker), front end (Geoff Coates), character art (Ian Lloyd) and sound (Frank Faugno), alongside art director Ron Bignell and producer Larry LaPierre. These are public production accounts. They do not establish the exact EA physics coefficients, source architecture or AI formulas.

A [contemporary GameCube review](https://www.nintendoworldreport.com/review/3841/ssx-tricky-gamecube) describes how aggression follows encounters, how character choice has personality and how grabs can combine with rotations. The [PS2 Central review](https://psx2central.com/reviews/psx2ssxtricky.htm) highlights redesigned courses where obstacles double as trick opportunities. A [later developer comparison](https://blog.playstation.com/?p=61506) recalls the importance of small changes to takeoff in the earlier games. These accounts suggest where to spend polish.

| Moment | Driftline decision | Cost or safeguard |
| --- | --- | --- |
| The start | A broad central jump at 60 m, flanked by pads. A wider opening camera shows the field. | Every course teaches the same first choice. Reduced motion skips the camera sweep. |
| Close pursuit | Five rivals have different paces. Sol hunts boost pads. Rex follows your line and swings out. Sitting in a wake and passing can trigger a response. | Each rival gives one draft reward. Pursuit acceleration is bounded. There is no forced knockdown or feud that traps a beginner. |
| The landing | A fresh move can give speed. Cross an unused pink rail on descent to carry a clean landing into a grind and get 10 boost. | The board must cross the rail height, align laterally and have at least 8 m left. A bad manual rotation can still fail. Skyline has its own gate. |
| The forks | At 266 m and 1,198 m the high path offers a ramp bonus. The low path gives a speed burst for clearing two gates. | The approach shows both names and objectives. Practice either side from the trail map. |
| Skyline | At 882 m spend speed to get onto the left express rail, or aim right for a pad. | The fast line needs 98 km/h. A miss leaves a way to recover. |
| The next attempt | Local times, splits and ghosts belong to one mountain. Gear belongs to one rider. Course stamps persist across both riders. | All routes are playable immediately. Equipment changes appearance only. |

### Why sound changes how a landing feels

[Johnny Morgan’s account on p. 73](https://www.mclibre.org/descargar/docs/revistas/wireframe/wireframe-50-en-202105.pdf#page=73) describes adapting Pathfinder from Need for Speed to vary musical layers with performance in the early series. The team also listened to music while building the experience. Nintendo World Report describes an audible full-meter cue in Tricky. [Nintendo Life’s retrospective](https://www.nintendolife.com/reviews/2011/06/ssx_tricky_retro) is more critical of the character dialogue. Strong personality and repetitive chatter are easy to confuse.

Driftline uses its own tracks with changing volume and filtering. Takeoff clears space in the mix. A landing, burst or pass brings it back. A separate sound signals a full meter. The [announcer](../src/booth.js) prioritizes events, allows at least 4.6 seconds between mid-run calls and uses each line once per run. The player can disable speech, keep captions with sound muted or opt into controller feedback. Restarting immediately keeps the track moving. The mix operates on the full track.

### What ratings can tell us

The [MobyGames review snapshot](https://www.mobygames.com/game/5327/ssx-tricky/reviews/) showed 3.7/5 from 66 player ratings and only one written player review. That reviewer recalled discovering an unexpected shortcut through watching another rider. It is a vivid anecdote and a tiny written sample. [Earlier review comparisons](Design-Study.md) cover other platforms and critics. Different platforms, self-selection, nostalgia and different dates make a pooled score misleading. Use these accounts to form hypotheses. A genuine test is whether someone notices a rival’s line and chooses it on their next run.

## What OpenTricky contributes

Examined [revision 221803f](https://github.com/GiZcesi/OpenTricky/tree/221803f0699988ceed61d33372ef49ae48407704). Its [build guide](https://github.com/GiZcesi/OpenTricky/blob/221803f0699988ceed61d33372ef49ae48407704/docs/building.md) distinguishes locally translated Xbox game logic from the host runtime. The repository does not contain the translated game. Downloading the port and playing it are separate steps. [OpenTricky](https://github.com/GiZcesi/OpenTricky#readme) expects an image of the US Xbox release. Driftline runs independently and has no disc requirement.

| Upstream work | Use here |
| --- | --- |
| [xboxrecomp input adapter](https://github.com/GiZcesi/OpenTricky/blob/221803f0699988ceed61d33372ef49ae48407704/xboxrecomp/src/input/xinput_device.c#L127-L220) and [its MIT license](https://github.com/GiZcesi/OpenTricky/blob/221803f0699988ceed61d33372ef49ae48407704/xboxrecomp/LICENSE) | Adapted attached-device selection, button mapping, Y direction, trigger handling and two-motor feedback for the browser in [pad.js](../src/pad.js). The [notice](../src/vendor/xboxrecomp-LICENSE.txt) ships with the game. Added a scaled dead zone and one short optional pulse per frame with a relevant event. |
| [Host pacing notes](https://github.com/GiZcesi/OpenTricky/blob/221803f0699988ceed61d33372ef49ae48407704/port/src/fps_cap.h) and [clock](https://github.com/GiZcesi/OpenTricky/blob/221803f0699988ceed61d33372ef49ae48407704/port/src/frame_clock.c) | Design reference only. Their Xbox target runs logic at 60 Hz. Driftline keeps its own 120 Hz simulation and blends the last two poses using the remaining fraction of a step. A maximum of one step of visual delay buys smoother motion at uneven refresh rates. Spin angles take the shortest arc. Network riders already have their own smoothing. |
| [Pad tests](https://github.com/GiZcesi/OpenTricky/blob/221803f0699988ceed61d33372ef49ae48407704/port/tests/pad_sdl_test.c) and [settings tests](https://github.com/GiZcesi/OpenTricky/blob/221803f0699988ceed61d33372ef49ae48407704/port/tests/settings_test.c) | Engineering references only. Browser-specific tests cover missing devices, optional rumble, input axes, progression and presentation. No native port dependency, EA executable, soundtrack, course or character files are bundled. |

## A cleaner, more playful interface

[Leandro Verassani’s Horizon Chase postmortem](https://www.gamedeveloper.com/production/user-interface-design-in-horizon-chase-a-natural-evolution-) offers a useful failure case. Yellow pickups were easy to confuse with direction arrows. Testing the HUD in motion also made protecting the horizon a priority. A static mockup would miss both problems.

| Screen | Question to answer first | What remains visible |
| --- | --- | --- |
| Home | How do I start? | Two riders, Race, Trick Run, Peak Cup with season progress, locker and online rooms. The current mountain opens the picker. |
| Mountain picker | What is different here? | Course art, terrain, stamp count, a remaining goal and a trail map with timed routes, practice lines and Summit Tour. No locked mountains. |
| Countdown | Where am I going? | Start sign, number, one short objective. Private racers see their seat and mountain. |
| Race | Who is ahead? | Position, time and a strip showing the field. The local marker is a tall white bar and competitors are cyan circles. Personal splits temporarily take priority over ghost distance. |
| Trick Run | What is this worth? | Score and next medal replace position and race time. The active link has a timer. The landing window has a bar and seconds. |
| Results | Did that route work? | Personal comparison, one next objective and immediate retry. Additional statistics sit behind Run details. Change mode or mountain directly. |

**Use visual energy selectively.** Slanted type, lime highlights and animated rider poses give the home screen its personality. Long instructions use sentence case. A pad has arrows, a ramp has stripes, a rail has a raised profile and a ring has a hole. Critical information should survive loss of color, sound or motion. Keep the line between the board and the next feature clear of persistent text. Inspect bright snow, city lighting, the tunnel and the fastest boost before adding detail.

**Reduce input surprises.** [Xbox navigation guidance](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-112-ui-navigation) and [text guidance](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-101-text-display) informed focus order, visible prompts and contrast. [Maddy Thorson’s Celeste notes](https://www.maddymakesgames.com/articles/celeste_and_forgiveness/index.html) explain how accepting a slightly early input can preserve intent. In Driftline, Assisted protects an aligned ramp approach and blocks late rotations. Manual keeps the risk. Gamepad confirmation is released before it can become a jump. Touch has a combined action and optional extra buttons. Slower offline speeds lengthen real decision time. Accessibility conformance has yet to be evaluated. Text scaling and nonvisual route guidance still need work.

## Why return voluntarily?

[Ryan, Rigby and Przybylski’s four studies](https://doi.org/10.1007/s11031-006-9051-8) relate perceived competence and autonomy to enjoyment, with relatedness also relevant in multiplayer. [A qualitative study of Celeste players who enjoy challenge](https://www.sciencedirect.com/science/article/pii/S1071581923002082) reports that a welcoming environment and low friction after failure can help persistence. Those samples cannot predict retention for a snowboarding game.

- **Competence.** Show the difference from the previous best and make the rider’s own line visible. Offer a concrete goal even after a poor run.
- **Autonomy.** Let the rider freely choose a fast route, a scoring line or a specific mountain challenge. The nine stamps never expire. No streak penalties, expiring rewards or equipment advantages.
- **Relatedness.** A recognizable rival makes a pass meaningful. Private codes let friends try the same course. Rooms are casual, client-simulated and last one race.
- **Low cost of failure.** A local retry skips the countdown. A wipeout explains the timing error. An assisted player can learn with a single trick button and later choose manual control.

## What the build actually demonstrates

Run `npm run check` and `npm run balance`. Each cell reports a Race time and a separate solo Trick Run score. Inputs run at the same 120 simulation steps per second. The first three columns after the course use Assisted. The manual script steers back toward center, holds grab and boost, spins and adds a flip when airtime allows.

| Course | Tap every ⅓ s | Tap on takeoff | Add a timed grab switch | Manual combination |
| --- | ---: | ---: | ---: | ---: |
| Kestrel Ridge | 54.90 s / 36,940 | 54.36 s / 43,750 | 53.34 s / 55,410 | 47.99 s / 68,010 |
| Ember Canyon | 60.05 s / 14,030 | 55.44 s / 17,690 | 54.25 s / 27,640 | 51.00 s / 33,690 |
| Prism Heights | 61.07 s / 12,370 | 53.46 s / 25,490 | 52.93 s / 31,810 | 48.72 s / 43,150 |

Timing the extra grip improves all three simulated scores. The manual combination leads these scripts on each mountain. The test for pad selection, boost and assisted takeoff taps can win on every mountain. Other regular rhythms can coincide with real ramps, so the comparison here only covers the listed strategies.

The old corner force could move a rider out of reach of a rail during the 40 m practice approach. With the current tuning, every press drill can be started hands-off until contact. A rail catch eases in over 160 ms. A held direction locks the press after 280 ms. The second-grip input can arrive up to 100 ms early. Missed landings discard pending aerial bonuses.

The six-rider rendering test groups 405 opaque parts into ten instanced meshes and checks their transforms and colors. Extra passes, terrain, labels, the personal ghost and the environment still have their own rendering costs. The browser playtest exercised automatic fallback to Classic. Frame rates on shipping hardware and repeat play by real players remain open questions.

### Next playtest

Run a small formative test with first-time and experienced riders, including players who use motor or visual accommodations. Alternate the order of builds and keep course, device and speed constant. Observe first, then ask what caused the last change in speed. Do not tell players to retry.

| Observation | Decision it should inform |
| --- | --- |
| Time to start, wrong menu selections and first successful trick without coaching | Simplify the home hierarchy or adjust the first ramp prompt. |
| Attempts to reach a deliberately chosen rail, visible misses and unintended spins | Tune approach cues and lateral tolerance before changing gravity. |
| Ability to report position, boost availability and next obstacle while riding | Remove competing HUD elements or move them to results. Test muted, reduced-motion, touch and controller play. |
| Voluntary second attempts, changed routes, time to regain control and stated reason for stopping | Distinguish curiosity or mastery from confusion. Compare the previous build with the stamp and best-difference screen. |
| Frame-time spikes, disconnects and disagreement on finish order | Test six separate devices, simulated poor connections and physical controllers before claiming broad readiness. |

Keep the personal ghost, solo records and choices on the device. No telemetry was added for this study.
