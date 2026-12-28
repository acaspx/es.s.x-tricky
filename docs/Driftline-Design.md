> This is the original 0.1 design and production plan. The [0.2 design study](Design-Study.md) covers the current controls, graphics, course changes and updated balance results.

# What makes SSX Tricky worth replaying?

**Player research and a production plan for Driftline**
27 December 2026

**Recommendation.** Spend the next development milestone on one fork in the course. Let a beginner see and take a safe line. Give an experienced player a risky jump that earns enough boost to reach a high rail. Show both players where the routes rejoin. If either thinks “I could beat that time by taking the other side,” the course has earned a second run.

## What players rated

These are snapshots of self-selected communities. A single player may rate the game on several sites. The samples mix platforms and years, so the figures should stay separate. Review text gives us design hypotheses, not a survey of why each person voted.

| Source | Result | Interpretation |
| --- | --- | --- |
| [Backloggd](https://backloggd.com/games/ssx-tricky/) | 3.9/5 from about 2,900 ratings | The largest direct player sample consulted. The displayed count is rounded. |
| [Grouvee](https://www.grouvee.com/games/391776-ssx-tricky/) | 3.86/5 from 831 ratings in the inspected snapshot | 228 gave five stars and 323 gave four. Together that is 551 of 831, or 66.3%. Another 227 gave three, and 53 gave one or two. |
| [GameFAQs, PS2](https://gamefaqs.gamespot.com/ps2/469884-ssx-tricky) | Great from 360 ratings. Difficulty rated Just Right from 195 responses | The difficulty responses use a different denominator. The labels are useful for setting the learning curve. |

For comparison, contemporary publication [Nintendo World Report](https://nintendoworldreport.com/review/3841/ssx-tricky-gamecube) gave the GameCube version **9.5/10**. A later [Nintendo Life retrospective](https://www.nintendolife.com/reviews/2011/06/ssx_tricky_retro) gave it **9/10**. Both are editorial judgments. Neither is a player average.

## Seven details that change how a run feels

### 1. The trick starts before the board leaves the snow

A player sees the lip, sets an approach, winds up and decides when to release. In the air, the decision changes to whether another rotation will fit. [Nintendo Life](https://www.nintendolife.com/reviews/2011/06/ssx_tricky_retro) describes that approach and the cost of a bad landing. Some [fans comparing the sequels](https://www.reddit.com/r/SSX/comments/1blj0ey/) prefer the next game's finer control.

**In Driftline** a tap is enough to jump. Holding increases airtime. Repeating a held rotation stops before it would force a late extra turn, but a fresh late input can still cause a fall. The time bar makes the reason for a crash visible. Test whether experts want an optional manual landing mode.

### 2. A trick changes the next racing decision

In the [game manual](https://manualzz.com/doc/22380004/ea-sports-ssx-tricky-video-game-user-manual), the difficulty of tricks feeds speed. A player can therefore make a rational racing decision to jump. An individual [GameFAQs reviewer](https://gamefaqs.gamespot.com/ps2/469884-ssx-tricky/reviews/46778) also describes a downside when a dominant special move makes the rest of the trick list redundant.

**In Driftline** clean tricks refill boost. Spend it now or save a full meter for Orbit Break. A special requires a fresh grab and enough air. Repeating the same move reduces its payout. Watch for players winning by holding a single button.

### 3. Discovery pays off over several runs

A [MobyGames player review](https://www.mobygames.com/game/5327/ssx-tricky/reviews/) recalls a cousin finding an unexpected rail shortcut. The memorable part is seeing another player use space you had dismissed as scenery. The [manual](https://manualzz.com/doc/22380004/ea-sports-ssx-tricky-video-game-user-manual) explicitly encourages experimentation with alternate lines.

**In Driftline** the opening jump competes with outside speed strips, and gold rings shift the best approach in solo play. These are lane choices. The next milestone needs a real diverging route with a visible rejoin, a time advantage and a recovery path for misses.

### 4. Sound tells you what just happened

[Nintendo Life](https://www.nintendolife.com/reviews/2011/06/ssx_tricky_retro) describes changes in the mix with place and location. [Research on interactive console audio](https://paperzz.com/doc/7642917/interactive-and-adaptive-audio-for-home-video-game-consoles) describes wind effects as information about jump height. A player can hear an opportunity without reading a gauge.

**In Driftline** the original track drops in volume in flight and comes forward on a special landing or in first place. Wind and rail effects respond to movement. The next audio pass should use independently mixable drums, bass and lead parts, with short original announcer lines. Test whether players can recognise a ready meter with the HUD hidden.

### 5. A rival feels different when they remember you

[Nintendo World Report](https://nintendoworldreport.com/review/3841/ssx-tricky-gamecube) notes that aggression changes with player treatment. [Players](https://www.reddit.com/r/SSX/comments/161v5mj/) describe the resulting decision about whom to challenge. Opinions on dialogue differ. The contemporary review enjoyed the banter, while Nintendo Life criticised much of the writing.

**In Driftline** close passes can trigger a comment and a short counterattack. These are local reactions. The next version should give one rival a memory across heats and let players turn chatter down separately. Measure whether testers can recognise that rival without a nameplate.

### 6. Spectacle works best when it makes the route easier to remember

[Fan discussions](https://www.reddit.com/r/SSX/comments/1h2fikn/) repeatedly mention venues and characterisation. The useful design lesson is that a location gives the player a cue for the next action.

**In Driftline** the gondola, lit tunnel and village mark different sections of the slope. For the next venue, change terrain and route logic together. A downhill observatory with rotating shutters could let riders choose a short timed passage or a long exposed arc around the building.

### 7. Friends teach one another the course

A [Grouvee reviewer](https://www.grouvee.com/games/391776-ssx-tricky/) singled out two-player sessions while expressing mixed feelings about solo play. Seeing a friend beat a line creates a specific reason to retry. This is qualitative evidence from a few players.

**Next test** add a personal ghost with split times, then local two-player racing. Compare voluntary rematches and route switching. The prototype currently offers local records and computer rivals.

## What the current build proves

These are scripted simulation runs from the same starting state. They test balance and reproducibility. They do not measure enjoyment, hardware frame rate or the experience of human players.

| Input strategy | Race time | Place of four | Solo points |
| --- | ---: | ---: | ---: |
| No inputs | 1:01.40 | 3rd | 2,540 |
| Hold grab only | 0:59.83 | 2nd | 18,390 |
| Spin in the air, recentre, hold grab and spend boost | 0:50.30 | 1st | 48,140 |

The active script wins by 9.53 seconds over held grab. The weak point is that a passive rider still finishes third and passes many features. A second course should test deliberate line choice before more scoring systems are added.

## The next playable milestone

Run a small formative test with six returning arcade-sports players and six newcomers. Give each person three uncoached attempts, rotate the order of race and solo modes, and ask them to narrate their preferred line afterward. Include an optional fourth run without a prompt to retry.

| Proposed acceptance check | If it misses |
| --- | --- |
| At least 5 of 6 newcomers land a trick by attempt two | Improve takeoff cues and input buffering. |
| At least 4 of 6 returning players explain a route tradeoff and change lines | Make the fork and rejoin more legible. |
| At least 8 of 12 identify why they fell | Adjust animation, camera and landing feedback before widening the tolerance. |
| At least 8 of 12 start a fourth run voluntarily | Interview those who stop about what they felt they had already mastered. |

These are product targets, not measured results. Repeat after revisions. A larger test is needed to compare small differences reliably.

## What a full build would take

The browser version is useful for tuning. For a PC release with freely traversable courses, prototype the same inputs in Godot 4 or Unreal Engine, starting with a kinematic board controller, surface normals, air control, camera collision and authored landing transitions. Keep the current tests as behavioural references. Plan to rebuild rendering and animation for full 3D.

| Scope | Staffing and duration | Estimated effort | Illustrative labour budget |
| --- | --- | ---: | ---: |
| Playtest revision with a fork, ghost and timing measurements | 2 people for 4–6 weeks | 2–3 person-months | $20k–$45k |
| One polished 3D course, two distinct riders and local racing | 4–6 people for 4–6 months | 16–36 person-months | $160k–$540k |
| Small commercial PC game with four courses, six riders, local multiplayer and progression | 8–12 people for 12–18 months | 96–216 person-months | $0.96m–$3.24m |

These are alternative scope estimates, not amounts to add together. Each uses an assumed loaded monthly cost of $10,000–$15,000 per full-time contributor and four weeks per planning month. They are planning scenarios, not vendor quotes. Marketing, licensed music, legal review, console ports, online services and contingency are excluded.

Start with gameplay and camera engineering, technical animation, environment and course design, art direction, audio and playtesting. Share roles for the first slice. Budget separately for networking, replay validation and live maintenance if online racing becomes a priority. Do that after two-player sessions show people want a rematch.

[OpenTricky](https://github.com/GiZcesi/OpenTricky) already offers online rooms and ghosts for owners of the original game. Its [FAQ](https://opentricky.com/faq) explains the disc-image dependency. Driftline is a separate implementation with its own course, characters, artwork and sound.
