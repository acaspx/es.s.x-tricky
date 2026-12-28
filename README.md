# Driftline

An original arcade snowboarding prototype for the browser. Ride 1,680 metres down Kestrel Ridge, through the covered section and past the mountain village. Race three computer rivals or chase a score in Trick Run.

![Driftline's orange-jacketed rider above Kestrel Ridge](assets/title.png)

## Play

Open **index.html** in a recent desktop browser. All artwork, audio, fonts and scripts are local. No install, account or game disc is required for the local copy.

For local development, run `python3 -m http.server 8000 --bind 127.0.0.1` in the project root and visit [localhost](http://127.0.0.1:8000/). This gives browser storage a consistent origin. Race time, Trick Run score and sound preference are stored locally when available.

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Steer on snow or spin in the air | A / D or left / right | Stick or D-pad horizontally |
| Flip in the air | W / S or up / down | Stick or D-pad vertically |
| Brake on snow | S or down | Down |
| Crouch and jump | Hold Space, then release | Hold A, then release |
| Grab | Hold X in the air | X |
| Spend boost | Hold Shift | Right trigger |
| Pause or resume | P or Esc | Start |
| Restart, mute, full screen | R, M, F | Use the on-screen menus |

Touch displays have on-screen steering, flip, grab, boost and jump controls. Use landscape for a wider view. Hold Jump to preload a takeoff and release it at the lip. Ramps also launch you automatically.

## Try these lines

- In **Race**, take the first blue strip at either edge and spend boost on the next straight. On a second run, try the centre jump, spin early and hold a grab for extra boost. Compare your times.
- In **Trick Run**, line up with a gold ring before the lip. Land the trick to double that jump's points. Link different moves within 5.4 seconds for up to 4×. Repeats earn less. Bronze, silver and gold start at 6,000, 12,000 and 20,000 points.
- Aim at the start of a pink rail to lock on. Stay for the payout or jump early to start a new trick. The taller rails lift you above the snow.
- At full boost, keep off the boost control, take a big jump and tap grab afresh with more than 1.04 seconds of air remaining. **Orbit Break** spins the board beneath your boots. Landing it earns points, a speed burst and a partial refill.
- Start rotations early. Each input commits a rotation and holding can repeat it. An incomplete landing costs speed, boost and your chain.

## Work on the game

Run `npm run check` with Node 18 or newer. The check includes syntax validation and nine deterministic simulation tests. No npm install or compilation is needed.

| Path | Responsibility |
| --- | --- |
| `src/ride.js` | Course layout, movement, rival behaviour, scoring and finish order at 120 simulation steps per second |
| `src/world.js` | Perspective projection, course drawing, terrain, particle effects and camera |
| `src/rider.js` | Articulated rider and board poses |
| `src/game.js` | Inputs, state transitions, audio, records and HUD |
| `src/game.css` | Responsive interface and touch layout |
| `test/ride.test.js` | Landing, scoring, special move, rail, timing and full-run checks |
| [Design and research](docs/Driftline-Design.md) | Player evidence, design tradeoffs, tests and production estimates |

This is a single-course Canvas 2D game with perspective-projected geometry. Forward movement follows the course with lateral control. The rivals follow scripted pace and steering rules. There is no online service, split-screen, collision combat or campaign.

## Assets

The two illustrations and instrumental loop were generated for this project. Sound effects, course details and rider graphics are created in code. The [Barlow Condensed font license](assets/OFL.txt) accompanies the font. The game uses no code, characters, music or files from SSX Tricky or OpenTricky.
