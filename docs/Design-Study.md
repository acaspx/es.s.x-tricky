# Driftline 0.2 · Give players a reason to take the other line

These results describe version 0.2. See the [0.3 study and current course comparisons](Gameplay-and-UI.md) for the latest build.

## Design decision

Keep the two riders and a single bright action on the opening screen. On the mountain, show the number that decides this event. Let players discover more depth by riding the same stretch differently. On the next run, tell them whether the change worked.

This study draws on release-era and retrospective reviews, player comments, developer interviews, accessibility guidance and 12 selected indie games. The selection emphasizes games with something concrete to teach a short downhill event. It is a qualitative comparison. A storefront description can establish a feature, but it cannot establish which feature caused a high rating.

## The appeal of SSX Tricky

### What the ratings actually measure

| Source | Snapshot | Limits |
| --- | --- | --- |
| [Nintendo World Report](https://www.nintendoworldreport.com/review/3841/ssx-tricky-gamecube) | 9.5/10, January 2002 | One contemporary review of the GameCube release |
| [Nintendo Life](https://www.nintendolife.com/reviews/2011/06/ssx_tricky_retro) | 9/10 in 2011, user score 7.5/10 from 145 ratings | Editorial and community views on the same site differ |
| [MobyGames](https://www.mobygames.com/game/5327/ssx-tricky/reviews/) | 87% from 40 critic ratings, 3.7/5 from 66 player ratings | Multiple audiences and platforms, one written player review in this snapshot |
| [Backloggd](https://backloggd.com/games/ssx-tricky/) and [Grouvee](https://www.grouvee.com/games/391776-ssx-tricky/) | 3.9/5 from about 2,900 and 3.86/5 from 831 | Earlier [project research](Driftline-Design.md) recorded these self-selected samples |

The ratings establish a strong reputation. The useful evidence for development is the particular moment a reviewer describes. Keep these samples separate, since players can rate the game on several sites. None of these reviews tested Driftline.

### Five moments that shaped the build

**1. Spot an opportunity before takeoff.** [Nintendo Life](https://www.nintendolife.com/reviews/2011/06/ssx_tricky_retro) describes planning the approach and changing lines after a bad landing. A [MobyGames player](https://www.mobygames.com/game/5327/ssx-tricky/reviews/) remembers discovering a rail by seeing a relative find it. A [fan discussion of favorite tracks](https://www.reddit.com/r/SSX/comments/by2caw/) emphasizes changes in scenery and pace. Our version uses the tunnel exit as the landmark. On the left, a wide gold track rises 8.65 m and accelerates toward 48 m/s. It requires 98 km/h at entry. A slower rider stays on snow and can steer right toward the blue pad. The paths meet again before the village. The choice is readable even after a missed attempt.

**2. Make the jump feel playable.** In [Wireframe's history of the series, pages 72–74](https://www.mclibre.org/descargar/docs/revistas/wireframe/wireframe-50-en-202105.pdf#page=72), developers describe tuning the original game's acceleration, hang time and descent. Driftline uses its own continuous timing curve. Big jumps linger near the apex and drop faster afterward, while the predicted landing time stays fixed. A charged manual release in the last 2.7 m of a ramp gets a 35% base bonus. A successful substantial move gives a landing impulse. The camera dips briefly unless reduced motion is on.

**3. Make the first trick easy and the next three interesting.** [Nintendo World Report](https://www.nintendoworldreport.com/review/3841/ssx-tricky-gamecube) praises responsiveness and linking grabs to grinds. Two player accounts describe [the appeal of accessible signature moves](https://gamefaqs.gamespot.com/ps2/469884-ssx-tricky/reviews/32362) and [the fatigue of repeating them](https://gamefaqs.gamespot.com/ps2/469884-ssx-tricky/reviews/46778). One tap can land a move here. Direction changes the grab. Variety earns four seconds of free speed. Repeated flat jumps give a smaller award and cannot refresh Rush, refill energy or trigger a signature. After the first tuning pass we found that mashing won races. The test below now guards against it.

**4. Give the opponents a reason to react.** [Wired](https://www.wired.com/2001/11/ssx-tricky) and [Nintendo World Report](https://www.nintendoworldreport.com/review/3841/ssx-tricky-gamecube) describe expressive competitors and rivalries. Nintendo Life was less enthusiastic about scripted dialogue. Driftline uses brief lines tied to events, with no unprompted voiceover. Riding less than 8 m behind a rival within a 1.8 m lateral window for 0.43 seconds gives one draft boost per opponent. Pass them in the next 2.2 seconds to see a response and a short counterattack. Rival memory lasts one run.

**5. Make the soundtrack tell the rider something.** [Nintendo Life](https://www.nintendolife.com/reviews/2011/06/ssx_tricky_retro) describes hearing changes with location and position. [Wireframe](https://www.mclibre.org/descargar/docs/revistas/wireframe/wireframe-50-en-202105.pdf#page=72) explains how early playtests incorporated breakbeats. Driftline's new original track, Kickflip, uses breaks, scratch effects and a prominent bass line. The mix recedes near the apex, returns on landing and opens up in first place. A short tone marks a full meter. A crowd reacts to Rush, signature landings, the express exit and the finish. Soundtrack and effects have separate levels. On local file URLs, volume changes remain active and the browser skips the extra music filter.

## Twelve indie references and the choices they informed

| Game and source | Useful design choice | Driftline application |
| --- | --- | --- |
| [Alto’s Adventure](https://www.builtbysnowman.com/press/sheet.php?p=altos_adventure) | A single trick input supports score and speed | The assisted Trick button works both on snow and in air. |
| [Celeste](https://store.steampowered.com/app/504230/Celeste/) | Small movement vocabulary and near-immediate attempts | Restart keeps the music moving and skips the countdown. |
| [Downwell](https://gdcvault.com/play/1023533/Polishing-the-Boots-Designing-Downwell) | Explore one mechanic thoroughly | A landing affects score, acceleration, charge and the next line. |
| [Neon White](https://neonwhite.rip/) | Learn shortcuts to improve a time | Compare three checkpoint splits with the best local race. |
| [Lonely Mountains: Downhill](https://store.steampowered.com/app/711540/Lonely_Mountains_Downhill/) | Scenic routes and risky faster lines coexist | Missing Skyline leaves the ordinary slope playable. |
| [OlliOlli World](https://store.steampowered.com/app/1190170/) | Routes and tricks let players express a style | A race and a score run reward different choices on the same slope. |
| [A Short Hike](https://blog.playstation.com/?p=351732) | Memorable places and changes in perspective | Use the tunnel exit, elevated rail and village as a sequence of landmarks. |
| [art of rally](https://store.steampowered.com/app/550320/art_of_rally/) | Stylized environments support a racing identity | Use a cool alpine palette, high-contrast jackets and distinct course markings. |
| [Mini Metro](https://store.steampowered.com/app/287980/Mini_Metro/) | Simple visual language and responsive sound | Combine color with geometry, arrows, labels and a selection check mark. |
| [Sayonara Wild Hearts](https://store.steampowered.com/app/1122720/) | Music anchors the motion and score chase | Keep music continuous through a retry. Mix it around the jump. |
| [Hades](https://www.supergiantgames.com/blog/hades-welcome-to-hell-update-patch-notes/) | Assistance is available through settings | Let players slow down or change schemes mid-run and retain progress. |
| [Balatro](https://www.playbalatro.com/faq) | A familiar action grows through score multipliers | Show a landed award and active multiplier, then let them recede. |

## Fewer decisions at once

- **Home.** Nova and Jett share the artwork. The check mark shows who will ride. Race is the bright default and Trick Run is the second choice. Best records replace the introductory labels after a completed event.
- **Run.** Race leads with place and time. Trick Run leads with points and the next medal. The keyboard guide disappears after the opening seconds. Advanced advice is tucked into How to Play. The starter touch layout hides separate Flip and Jump buttons until requested.
- **Finish.** A single unearned badge gives the next run a purpose. Detailed statistics are behind Run details. Each rider has separate badge progress.
- **Accessibility.** [Xbox input guidance](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/107) informed keyboard remapping, toggle boost and eliminating required simultaneous input for basic tricks. [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/include-an-option-to-adjust-the-game-speed/) informed 60%, 80% and 100% speeds. [Motion guidance](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/117) informed reduced camera roll, zoom, impact and particle effects. Assisted mode guards late rotations. Race position, trick readiness and success are visible without sound. Steering still requires visual tracking and sustained input. Controller remapping and fully nonvisual navigation of the slope remain open work.

## Applying the supplied Afterlight article

The article *Building a photorealistic browser game with GPT-6.3 Astra* separates static lighting work from moving objects, ties audio to actual movement and checks scenes from specific viewpoints. In this build, course construction precomputes blue shadow tints, bank shading and tunnel light pools in vertex colors. The GPU renders moving riders, contact shadows and dynamic lighting. Nearby 64 m sections are submitted together. The snow texture and glossy equipment use different material responses. This is a stylized approximation with no path tracing, HDR pipeline or imported Afterlight assets.

The camera checks at the start, in the tunnel and above Skyline exposed two issues. The mountain backdrop sat mostly below the snow line, and rotating box-shaped tunnel walls left gaps. We adjusted the background projection and joined the tunnel panels along shared edges. The phone check also moved the course label away from the riders' faces.

## What actually changed in the simulation

Run `npm run balance` for the [reproducible scenarios](../scripts/balance.js). Each row runs a separate Race and Trick Run. The solo course has rings and no drafting. The strategies are test inputs, not recordings of people.

| Strategy | Race time | Place | Solo points |
| --- | ---: | ---: | ---: |
| Coast | 59.59 s | 3rd | 2,540 |
| Hold grab | 58.37 s | 3rd | 18,400 |
| Assisted, tap every third of a second | 59.40 s | 3rd | 19,930 |
| Assisted, tap just after automatic takeoff | 52.61 s | 1st | 68,960 |
| Manual, recenter and combine spins, flips, grabs and boost | 48.25 s | 1st | 84,930 |

The timed assist script beats repeated tapping by 6.79 seconds. The manual combination script saves another 4.36 seconds. Both win. A player with a single button can reach gold. That leaves an open question about whether the 20,000-point medal is too easy after someone learns to use the first jump.

## Next experiment

Invite six newcomers and six experienced arcade riders to play three uncoached runs each. Include people who use alternative inputs or reduced motion. Watch where they look at the first ramp and whether they can both name and reach Skyline. Record first-trick success, unprompted route changes, wrong-button presses, repeat attempts and discomfort. Check the same runs on a physical phone and gamepad. If most players can earn gold immediately, try a higher optional platinum target while keeping the beginner threshold. If players miss the fork, move the visual cue earlier before adding another prompt. No human study has been performed yet.

## 0.2.1 follow-up · racing against your own line

[OpenTricky](https://opentricky.com/) presents night racing and the option to challenge leaderboard ghosts. Here, **Aurora** gives Kestrel Ridge a night sky, cooler snow, glowing edge lights and a brighter moving light under boost. **Daylight** keeps the same route and start conditions. A personal ghost makes split differences visible between checkpoints without an online leaderboard. It samples the player's position and pose at 12 Hz on the simulation clock and interpolates at render time. It disappears during close overlap to keep the rider readable. The ghost is excluded from collision, drafting, AI and finish order. Both graphics paths use the same replay. The settings toggle controls visibility.

These features use original art and Driftline's own simulation. This browser game runs independently. The separate OpenTricky launcher currently requires an image of the US original Xbox game disc.
