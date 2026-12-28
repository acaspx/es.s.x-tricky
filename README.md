# Driftline

Choose Nova or Jett and ride 1,680 metres down Kestrel Ridge. In **Race**, beat three rivals. In **Trick Run**, jump through rings, link moves and chase a medal.

![Nova and Jett at Kestrel Ridge](assets/title.png)

## First run

Open **index.html** in a recent desktop browser. All game assets and scripts are local. No game disc, package install or account is needed for the local copy.

For a consistent storage origin and the full adaptive soundtrack, run `python3 -m http.server 8000 --bind 127.0.0.1` at the repository root and visit [localhost](http://127.0.0.1:8000/). The game stores personal bests, race splits, rider badges and preferences locally when browser storage is available.

Start with **Assisted** controls. The board accelerates on its own. Aim for the middle ramp and tap **X** at takeoff. Steer onto a blue pad or tap **Shift** to spend boost. Press **R** to try again immediately.

| Action | Default keyboard | Standard gamepad |
| --- | --- | --- |
| Steer on snow or spin in air | Left / right or A / D | Stick or D-pad horizontally |
| Flip in air or brake on snow | Up / down or W / S | Stick or D-pad vertically |
| Jump | Space | A |
| Trick or grab | X | X |
| Boost | Shift | Right trigger |
| Pause or resume | P or Esc | Start |
| Restart, mute, full screen | R, M, F | Use the on-screen menus |

In **Assisted**, tap jump for a charged takeoff, tap Trick to jump and perform a move, and tap Boost to toggle. Late spins and flips are blocked. In **Manual**, hold jump and release it at the lip. Hold grab in the air or boost when needed. A late rotation can wipe you out. The two schemes share records. Standard gamepad mappings depend on the browser and controller.

From **Settings** on the menu or pause screen, change the seven riding keys, game speed, tips, motion, touch layout, graphics, soundtrack and music or effect levels. Slowing play changes the simulation rate for riders, timing windows and the race clock together. On touchscreens the assisted layout combines Jump and Trick. Enable **Extra touch buttons** for a separate Jump and Flip.

## Aurora and your personal ghost

Kestrel Ridge opens under the northern lights. Switch to **Daylight** using the course button on the home screen or Lighting in Settings. Both views use the same course and timing.

Set a new personal best in Race to record your line. The next race shows a translucent rider labelled **BEST** and the distance to that run. The ghost fades when you overlap, cannot draft or score and never changes the four-rider standings. Switch off **Personal race ghost** in Settings to hide it. Existing records without replays keep their time until you improve it. The recording stays in the browser and requires storage to persist between sessions.

## Lines worth trying

- **Skyline Express** starts 882 m down the course. After the tunnel, move left and boost onto the wide gold rail at 98 km/h or faster. Stay on for the full 84 m. The blue pad on the right is another way through.
- **Drafting** rewards staying close behind a rival for about half a second. Each rival gives one draft boost per run. Overtake while the burst is available to provoke a counterattack.
- **Rush** grants four seconds of free boost after three different moves in one chain. A scoring landing extends the chain by 5.4 s. Mix rails, spins, flips and grabs for up to 4×. Repeated flat jumps within 4.8 seconds pay less until a terrain takeoff or a break.
- **Perfect pop** rewards releasing a charged manual jump in the last 2.7 m of a ramp with 35% extra base points. Hold a direction and grab for a different pose. In Trick Run, a gold ring doubles the points on a successful scoring landing. Medals start at 6,000, 12,000 and 20,000.
- **Signature** moves spend a full meter. On a fresh jump with over 1.04 s left, tap Trick or Grab. Nova performs Comet Kick and Jett performs Orbit Break. Both award a partial refill and a burst on landing. Each rider can earn five badges across completed runs.

## Development

Run `npm run check` with Node 18 or newer. No npm install or compilation is needed. The checks validate syntax and run 20 deterministic simulation tests. Run `npm run balance` for the scripted runs behind the [review and UX study](docs/Design-Study.md). See also the [original research and production plan](docs/Driftline-Design.md).

| Path | Responsibility |
| --- | --- |
| `src/ride.js` | Deterministic course, movement, tricks, rivals and scoring at 120 steps per simulation second |
| `src/ghost.js` | Personal best capture and interpolated playback at 12 samples per second |
| `src/alpine.js` and `src/crew.js` | WebGL 2 terrain, procedural props, light and animated riders |
| `src/world.js` and `src/rider.js` | Classic Canvas 2D graphics when WebGL 2 is unavailable or performance is low |
| `src/game.js` and `src/game.css` | Input, menus, audio, preferences, records and run feedback |
| `test/ride.test.js` and `scripts/balance.js` | Gameplay checks and repeatable comparisons |

**Auto** starts with 3D where available and reduces resolution under sustained load. It switches to Classic after further very slow frames. **Prefer 3D** skips the performance switch. Classic also handles missing or lost WebGL contexts. The artwork is stylized and the course guides forward movement. This build has one course, local scores and computer rivals. There is no online service, split-screen, voice acting or full campaign.

## Assets and licenses

The title and two mountain illustrations, original instrumentals **Kickflip** and **First Light**, and crowd effect were generated for this project. The board, riders and props are rendered from code. The browser synthesizes wind and action cues. The project distributes [Barlow Condensed under the OFL](assets/OFL.txt) and the unmodified classic browser build of [Three.js 0.160.1 under MIT](src/vendor/three-LICENSE.txt) for offline use. It contains no code, characters, music or game files from SSX Tricky or OpenTricky.
