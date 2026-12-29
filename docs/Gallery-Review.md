# SkyShredX 0.30.0 · Gameplay and graphics review

## Try the fork

Open **Choose course → Kestrel Ridge → Trail map → Frost Hollow**. Pass the two pairs of blue flags. Between them, line up with the red rail just inside the arch. Hold left for a tail press or right for a nose press. Change direction at **Hold now** and stay on the opposite edge through the cyan band. Listen for the rising cue. The bonus settles when you leave the rail. Retry on Pine Crown to compare the jump line.

The fifth split runs from 5,016 to 5,280 m. The 112 m roof covers the technical side only. A rider who misses the 90 m rail can still complete the gate objective. Each of the 70 individual branches is available in practice once its mountain unlocks.

| Mountain | Covered rail | Open jump | Full-width passages | Weather and first reflection |
| --- | --- | --- | ---: | --- |
| Kestrel Ridge | Left · Frost Hollow | Pine Crown | 2 | Light flakes · 74 ms |
| Ember Canyon | Right · Ochre Arch | Sunset Rim | 3 | Amber grit · 132 ms |
| Prism Heights | Left · Subway | Glass Promenade | 3 | Violet flurries · 61 ms |
| Whiteout Pass | Right · Blue Grotto | North Face | 4 | Driving blizzard · 109 ms |
| Talgar Lights | Left · Moon Tunnel | Lantern Ridge | 3 | Slow blue drift · 89 ms |
| Everest Icefall | Right · Crystal Vein | Snow Saddle | 5 | Fast spindrift · 147 ms |
| Saffron Rift | Left · Falaj | Dune Star | 5 | Low blowing sand · 166 ms |

## Findings and fixes

| Failure to look for | Change | How to check |
| --- | --- | --- |
| A rapid edge reversal kicks sideways, then feels slow to turn | Soften the first impulse and accelerate the transfer through neutral. Keep the slower bite on ice. | At 28 m/s Nova crossed neutral in six physics ticks, previously seven. The initial lateral velocity change fell from about 3.03 to 2.87 m/s. This measures board response, excluding device latency. |
| A late input disappears between rotations | Extend the queue for a fresh directional tap from 90 to 135 ms. Keep grip choice, landing and a held direction separate. | Tap just before a spin ends. Try again with too little air. The recovery deadline still applies. |
| A rider snaps into a signature or goes rigid on landing | Ease release and catch around the original apex. Carry edge pressure through the pop and brace. | Sample both move types for all eight riders. Phase must advance throughout and reach the midpoint on time. |
| Holding a single direction wins everything on a rail | Make an optional second press available on rails 50 m or longer. The opposite edge needs 165 ms inside the window. Allow 135 ms of lead time. | Early holds, taps and late attempts earned no switch bonus. Repeated changes scored once. Both directions passed on all seven new rails. |
| A feature punishes a successful grind | Move a bumper out of the exit and clear overlapping features around the new line. | Trace the rail at one-metre intervals. Check a full grind and a miss through the gates. |
| Snow and tunnel sound affect both branches | Sample the rider's side and distance for cover. Use the same gust in weather and audio. Fade the wind at entrances, tune the edge texture, rail tone and reflection per course. | Compare two positions at the same distance on opposite branches. Both renderers use the same arch geometry. |
| Traversal or restarting practice does work for distant scenery | Index the visible course strips. Limit updates for signs, hoops and shadows to nearby strips. | Seek forward, then backward, including a restart. Verify the old strips disappear and the new ones draw. |
| A desert route fails to count for mastery | Extend the saved-key filter to seven mountains and ten branches. Add the new branches to the daily rotation and ghost challenges. | Verify the last branch on Saffron. A previous v15 Cosmo challenge still yields 360 points in 578 ticks with the earlier control timing. New links use v16. |

A successful switch adds 720 base points on a regular long rail or 1,100 on the tunnel rail, up to 12 boost and a short drive on exit. Ordinary presses and safe grinds remain available. Wider projected bends and camera aim now share the same course-specific scale. All courses remain 5,760 m long.

Race and Cup use the same title depth treatment as Trick Run. The new Saffron map and card use original generated artwork inspired by Liwa's layered ridges, flats and palms. The scene is fictional and the map is schematic.

## Evidence and limitations

The syntax and test run passed 239 of 239 checks. The seven-strategy balance simulation put a timed takeoff and grab switch ahead of coasting and repeated tapping on every course. It placed fourth on Everest and third on Saffron. These are deterministic runs. Human difficulty still needs playtesting.

The browser check covered the home screen, Saffron map and Frost Hollow practice in Classic and full-quality 3D. The approach showed the two choices together. No shader error appeared. The mixer tests check parameters. They cannot judge loudness on speakers or headphones.

### Six-rider stress run

Node 24, 324 samples per course at a nominal 1920 × 1080. Each sample measures elapsed CPU-side time for two simulation ticks and a scene update with Cosmo, five other riders, simultaneous supers and prize gear. The test driver updates matrices without rendering pixels. GPU time, the DOM, audio, display presentation and most of the course distance fall outside this test.

| Course | Combined p95, ms | Worst, ms | Worst super landing, ms | Over 16.67 ms |
| --- | ---: | ---: | ---: | ---: |
| Kestrel Ridge | 4.001 | 41.276 | 3.843 | 1 |
| Ember Canyon | 1.578 | 5.053 | 1.982 | 0 |
| Prism Heights | 0.727 | 10.643 | 0.678 | 0 |
| Whiteout Pass | 1.083 | 8.555 | 2.598 | 0 |
| Talgar Lights | 0.865 | 4.901 | 1.407 | 0 |
| Everest Icefall | 1.033 | 26.940 | 7.869 | 1 |
| Saffron Rift | 0.903 | 3.826 | 0.771 | 0 |

Two of 2,268 samples exceeded budget, both during signatures. Kestrel split its 41.28 ms between simulation and scene preparation. Everest spent 26.86 ms of 26.94 ms preparing the scene. A separate diagnostic run with garbage collection and deoptimization tracing instead recorded one 18.72 ms carving spike on Prism. Collection pauses occurred during that process, but these observations do not establish the cause of the original spikes. The next performance test should capture repeated runs on target GPUs and correlate those frames with allocations, shader work and audio. A sustained 60 FPS remains unverified.

Reproduce from the repository root with the following commands.

```sh
npm run check
npm run balance
node scripts/benchmark.js --shared --carve --cosmo --prizes --thread
node --trace-gc --trace-deopt scripts/benchmark.js --shared --carve --cosmo --prizes --thread
```

## Design references

- [WRC 7 track design](https://www.gamedeveloper.com/design/racing-level-design-the-rally-case) and [SSX players on memorable courses](https://www.reddit.com/r/SSX/comments/by2caw/) informed the visible landmark at the decision point. The arch and exposed lip advertise the two actions before the divider.
- [Shredders players on rail controls](https://www.reddit.com/r/ShreddersGame/comments/tsdu1z/) motivated the explicit timing cue and the choice to reuse steering. Forum posts describe individual experiences.
- [Fix Your Timestep](https://new.gafferongames.com/post/fix_your_timestep/) and [Spring Roll Call](https://www.theorangeduck.com/page/spring-roll-call) informed the separation of the fixed game clock from the visual easing.
- [Three.js InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html) informed the decision to retain shared weather geometry and restrict updates to visible strips.
- [Liwa dune morphology](https://onlinelibrary.wiley.com/doi/abs/10.1002/esp.3318) and [NASA Earth Observatory on the Empty Quarter](https://science.nasa.gov/earth/earth-observatory/empty-quarter-9054/) informed the Saffron composition.
