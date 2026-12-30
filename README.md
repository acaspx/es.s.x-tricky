# PeakShredX 🏂

**Kai’s taking the high line. Think you can beat him through the gates?**

![The Kestrel Ridge showdown](assets/kestrel-duel.webp)

Seven mountains. Eight riders. Five rivals who remember the score. Carve through the trees, switch your press inside an ice tunnel, then take a snowboard into the desert.

[First run](#first-run) · [Launch review](docs/Release-2027.md) · [Rider guide](docs/Rider-Guide.md) · [Graphics and camera](docs/Graphics.md) · [Playtest log](docs/Playtest.md) · [Release notes](docs/Release-Notes.md)

## New in 0.52.0

Try a heel-to-toe turn and watch the knees lead the shoulders. Each rider has a different stance and silhouette, with compact bindings and a tailored kit. Look for the split sails at Prism Heights and the tall blue fins at Everest Icefall. [Read the rendering checks](docs/Graphics.md).

## New in 0.51.0

Take the cyan tunnel or launch from the gold roof on all seven mountains. Every rider can now choose a Boost, Turn or Air board in the silver Locker. Listen for the new opening mix when you start the game.

## New in 0.50.0

Tap **X** on a rail for a Bluntslide or press **Space + X** for Crossbow. Ride the raised gold ends of 21 new launch lines for big air. **Space** jumps and **X** grabs in flight. Visit the Locker for a close look at the eight new jacket cuts and prints.

## New in 0.49.0

Try the new Mountain Radio host and listen for the applause when you win a race. The mix evens out the volume across songs, brings the music back smoothly after each call and keeps the beat under big jumps. Select **First Chair** in Sound for a mellower ride. Read the [audio report](docs/Mountain-Radio.md) for the measurements and listening checks.

## New in 0.48.0

Take a hard turn in Whiteout Pass and switch edges. The old plume disperses behind you as your new line cuts the snow. In the Locker, check the padded gloves and boot hardware, then try a one-foot release in Big Air. The [playtest log](docs/Playtest.md) covers browser frame timing and the seven-course checks.

## First run

Already have a playtest invite? Open the game in your browser and pick **Story Mode → Nova → Start as Nova**. If you prefer raw speed, try Dom.

**Which foot leads?** Choose Regular (left) or Goofy (right) in **Settings → Controls → Stance**. Try a long S-turn on Whiteout Pass. Watch the nose tip into the bend, let the tail follow, then cut back across the ice.

**Playing on a phone?** Slide from one arrow to the other without lifting your thumb. The gap lets the board run straight. Hold closer to the gap for a gentle edge. Try it on Big Air, then open **Choose course → Practice lines** and chase your first clear.

**Desktop playtest** · Extract the whole ZIP. Double-click **index.html** in the extracted folder. Keep your main save in the hosted game. Local file saves stay separate and some audio effects need a server.

For a local run, open [index.html](index.html) from a downloaded copy of the repo. For private race rooms and the full audio mix, use Node.js 22.13 or newer.

```sh
git clone https://github.com/acaspx/es.s.x-tricky.git
cd es.s.x-tricky
npm start
```

Open [localhost on port 8000](http://127.0.0.1:8000/). No build or package installation is needed. Progress stays in the browser you play in, so come back to the same address to pick up your season.

## Race the white stripe 🏔️

Start **Kestrel Ridge → Trick Run**. At the tunnel exit, look down the icy chute for the pink flags. Finish your turn on the grippy shoulder, then tuck down the middle. In **Manual** or **Pro**, hold Space and release just as the board crosses the white stripe. In **Assisted**, tap Jump at the lip. The music rides over the gap with you.

Try it again on **Saffron Rift**. The fast line there is polished salt.

## Catch the light 🌄

Try **Big Air** at Kestrel Ridge. Let the center ramp launch you. Hold a grab and watch for the arrows near the peak. Tap left for speed or right for style. The camera pulls back in time to pick your landing.

Switch to Talgar Lights to see the same board under floodlights. Look for the heel buckles, the reflection on the goggles and the little keepsake on each rider’s jacket. In **Settings → Sound**, press **Test Icy** and keep tapping the same button for Frosty, Peak, Radio, Win and Intro. Compare **Test Rider** before setting your voice level.

## One jump, two grabs 🧊

Pick **Choose Course → Kestrel Ridge → Practice Lines → Air link**. Let the ramp do the work. Once you leave the lip, hold **Space + X** until you see **Backdraft**. Keep Space down and swap X for Shift. When the second boot swings out, you’ve got **Kickout**. Touch down clean for **3,620 points** and listen for **FROSTY**.

Ready for **PEAK**? Try the Super session or [build a three-landing combo](docs/Rider-Guide.md#air-links).

## Two gates, one rail, no room to coast

Choose **Kestrel Ridge → Practice lines → Fir Switch**. Cross the first violet gate and cut left. Hold a press as the board catches the rail. Switch edges on cyan, then pop on gold. That’s your first Cutback. Now try it against Kai.

## The first chair challenge

1. **Take the low road.** The board picks up speed on its own. Lean into the first turn and straighten up as you exit. Steer through the short gold stripe under each blue gate for an Apex line.
2. **Leave the ground.** In Assisted, tap **Space** at the lip and hold **X** once airborne. Change your grip when the switch cue appears.
3. **Bring home Northstar.** Finish in the top three in the Open Qualifier. Inspect your new board, equip it and take it into Skyline Jam.

The nine stars under Story Mode belong to your current rider. Earn all nine for **Ridge Ace**. A fresh rider gets a fresh rivalry.

**Beat Kai? Your season just opened up.** Select your rider again to see **Tour ratings**. Pick a card to replay a single event, or line up against Sol, Bea, Rex and Azul on successive full tours. Three Platinum medals earn **Platinum Ace**. Can you put up 250,000 in Skyline Jam and take both races at Diamond pace? [See the targets](docs/Rider-Guide.md#chasing-platinum-and-diamond).

## Pick your trouble

| I want to… | Drop in here |
|---|---|
| Beat Kai one on one | **Story Mode** → qualify, score 18,000 in Skyline Jam and meet him in the duel |
| Race right now | **Story Mode → Quick Race** on your selected mountain |
| Learn one jump | **Big Air** → land a trick in either marked lane |
| Make one absurdly long combo | **Trick Run** → connect a jump, landing carve and rail |
| Race for a trophy | **Cup** → eight mixed events or four rounds of racing or freestyle |
| Race a friend | **Online Race** → create a room and share the eight-character code privately |
| Take a board to the dunes | Win and save a Cup, then finish top three in a race on Everest Icefall |

## Pocket controls

| Move | Keyboard | Gamepad |
|---|---|---|
| Carve or spin | A / D | Left stick sideways |
| Tuck or brake | W / S | Left stick forward or back |
| Jump | Space | A |
| Grab in air | Hold X | Hold X |
| Bluntslide on a rail | X | X |
| Crossbow on a rail | Space + X | A + X |
| Backdraft in air | Space + X | A + X |
| Kickout in air | Space + Shift | A + RT |
| Boost | Shift | Right trigger |
| Signature | Enter | Right bumper |
| Pause | Esc | Start |

**Gold means you’re spending boost.** The percentage under your speed shows how much is left. A cyan trail and a countdown mean you’re riding on free boost. Try linking a long combo, then save your reserve for the finish.

On a phone, press Jump and Trick together on a rail for Crossbow. Enable **Settings → Extra touch buttons** for a dedicated Flip control. The [full guide](docs/Rider-Guide.md) covers Pro takeoffs, transfers, secret routes, unlocks and multiplayer.

## Give us your worst landing

If you clip through a ramp, lose a combo or see a blank mountain, tell us the **course, nearest landmark, rider, control scheme and browser**. A short clip and what you pressed just before it happened help us reproduce it. Keep invite links and room codes private.

## Under the board

The game runs a 120 Hz simulation with WebGL and a Classic canvas fallback. Run `npm run check` for the regression suite. Explore the [development guide](docs/Development.md) or [review the playtests](docs/Playtest.md).

Build the desktop ZIP with `python3 scripts/package-desktop.py` from a clean checkout. It includes the browser game, credits and riding guide. The script checks the asset paths and archive integrity and leaves any existing archive alone.

## Assets and licenses

The title art, rider portraits, background panoramas, mountain selection illustrations, original instrumentals **Kickflip**, **First Light**, **Lift Ticket** and **Night Shift**, wind loop and crowd effect were generated for this project. The new English host in `assets/booth` was generated with OpenAI Sound. The calls were edited and level-matched, then mixed with a vocoder double and stereo delay. The victory crowd combines the project's clapping and cheering recordings. The three arena calls have short, filtered echoes in the audio files so their tails follow voice volume and mute. The board, riders and props are rendered from code. The browser synthesizes board edge noise, metallic rail resonance and impact cues. The project distributes [Barlow Condensed under the OFL](assets/OFL.txt) and the unmodified classic browser build of [Three.js 0.160.1 under MIT](src/vendor/three-LICENSE.txt) for offline use.
The browser gamepad adapter in [pad.js](src/pad.js) adapts controller mapping and feedback from [xboxrecomp in OpenTricky](https://github.com/GiZcesi/OpenTricky/blob/221803f0699988ceed61d33372ef49ae48407704/xboxrecomp/src/input/xinput_device.c), copyright 2026 sp00nz, [MIT license](src/vendor/xboxrecomp-LICENSE.txt). PeakShredX uses its own game logic, courses, characters and audio. No EA executable or game data is included.
