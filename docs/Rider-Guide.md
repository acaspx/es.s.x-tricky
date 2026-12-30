# Rider guide

[Home](../README.md) · [Controls](#first-run) · [Choosing a route](#pick-a-line) · [Championships](#championships-and-gear) · [Private races](#private-races)

## Kestrel Ridge with Kai

Choose **Story Mode** and pick a rider. The Open Qualifier unlocks Northstar for a podium. In Skyline Jam, 18,000 points earns the Polar Flare jacket. Beat Kai in the Rival Duel for Goldwing. Each new star on that rider’s best result earns 100 XP, up to 300 per event and 900 across the three events. Improving a Bronze to Gold adds 200 XP. Matching your best adds zero. Platinum and Diamond improve your medal and can earn you an Ace title at the same 900 XP. You can switch riders and return to an earlier chapter later.

Choose **Quick Race** in the same rider menu to race on the mountain you selected at home.

## Chasing Platinum and Diamond

New gear appears on the results screen. Choose **Equip now** to wear it, or keep your current kit. After winning the Rival Duel, choose **Next** for **Tour ratings**. Return any time by choosing the same rider in Story Mode. The game highlights your lowest medal unless a full replay is in progress. Select any card for its target and use the middle button for a single event. Bronze, Silver and Gold correspond to one, two and three stars. The event cards show your highest medal. Platinum and Diamond each require a three-star finish and the corresponding target in one run. The home tile keeps the nine stars for XP. Earn three Diamonds with one rider for **Diamond Ace**.

| Kestrel Ridge event | Platinum target | Diamond target | Line to try |
|---|---|---|---|
| Open Qualifier | Win in 2:45.00 or faster | Win in 2:42.00 or faster | Link the blue gates and spend boost on the exits. |
| Skyline Jam | Score at least 120,000 | Score at least 250,000 | Change grips on long airs and land your combos before the next feature. |
| Rival Duel | Win by at least 75 m in 2:43.00 or faster | Win by at least 85 m in 2:42.00 or faster | Take the cutback rail. Use the free boost from a landed signature on the way out. |

Choose **Replay tour** to face Sol, then Bea, Rex, Azul and eventually Kai again. Keep the same rival for the whole tour. Beat the original goal to advance. **Resume** picks up at the next unfinished event, even after a reload. Individual retries leave that place intact. The time or score beside a medal is your lifetime best for that rider and event. It can come from a different attempt. A slower run never takes a medal away. Each opponent has a separate head-to-head record.

Race splits compare against your fastest run of that event. Skyline Jam shows points left to the next target. Use **Settings → Sound → Voice captions & banter** to bring back speech text while riding.

## First run

Open **index.html** in a recent desktop browser. All game assets and scripts are local. No game disc, package install or account is needed for the local copy.

For online rooms, a consistent storage origin and the full adaptive soundtrack, run `npm start` with Node 22.13 or newer at the repository root and visit [localhost](http://127.0.0.1:8000/). The game stores personal bests, race splits, rider badges and preferences locally when browser storage is available.

Start with **Assisted** controls. The board accelerates on its own. Aim for the middle ramp, tap **Space** at the lip and hold **X** in the air. Steer onto a blue pad or tap **Shift** to spend boost. Press **R** to try again immediately.

| Action | Default keyboard | Standard gamepad |
| --- | --- | --- |
| Steer on snow or spin in air | Left / right or A / D | Stick or D-pad horizontally |
| Tuck / brake on snow, flip in air | Up / down or W / S | Stick or D-pad vertically |
| Jump | Space | A |
| Grab in air | Hold X | Hold X |
| Bluntslide on a rail | Tap X | Tap X |
| Crossbow on a rail | Space + X | A + X |
| Backdraft in air | Hold Space + X | Hold A + X |
| Kickout in air | Hold Space + Shift | Hold A + right trigger |
| Arch hold | V | Left trigger |
| Boost | Shift | Right trigger |
| Tail press on snow | C | Left bumper |
| Signature | Shift + Return or Return | Right bumper |
| Pause or resume | P or Esc | Start |
| Restart, mute, full screen | R, M, F | Y to restart offline, menus for sound and screen |

In **Assisted**, tap Jump for a charged takeoff. Trick only works on rails or in the air. Tap Boost to toggle. Late spins and flips are blocked. In **Manual**, hold jump and release it at the lip. Hold grab in the air or boost when needed. A late rotation can wipe you out. In **Pro**, set your edge first. Hold Jump and aim a spin or flip without steering. Release Jump and center the stick for one rotation. All three schemes share records. Standard gamepad mappings depend on the browser and controller. Enable optional dual-motor feedback in Settings. A Jump tap just before an aligned ramp carries into the launch in Assisted mode.

Choose **Settings → Controls → Stance** before you drop in. Regular puts your left foot forward and Goofy puts your right foot forward. The setting applies to all riders on this device. Your steering inputs and trick timing stay the same. Set it between runs for recorded races and challenges.

Roll onto one edge before a bend and let the board run flat as you switch sides. A sharp correction drags the tail and costs speed. The lighter, loose patches on the shoulders slow you more. Ride the firmer line around them, then carry your speed through an icy tunnel or down a steep approach. Climbing a bank costs momentum. Aim back down before you reach the lip.

From **Settings** on the menu or pause screen, change the nine riding keys, game speed, tips, motion, touch layout, graphics, soundtrack and separate music, voice and effects levels. Slowing play changes the simulation rate for riders, timing windows and the race clock together. On touchscreens, Jump and Trick are separate. Enable **Extra touch buttons** for a dedicated Flip control.

## Air links

Once you’re airborne, hold Grab to keep your hand on the board. In Assisted mode a quick tap still cues a trick. Hold Jump and Grab for **Backdraft**. Both hands reach behind you and pull the heels up. Keep Jump down and switch to Boost for **Kickout**. One boot swings clear while the other stays planted. You can start with either move.

On touch, press the middle of either steering arrow for a full carve. Slide toward the gap for a softer turn, through the center to ride straight, and onto the other arrow to switch edges. You can hold a trick with your other thumb.

Use Jump with Trick or Boost. In Assisted mode the Jump button sits above the left pad. Rebinding Jump, Grab or Boost also changes the combinations. Each grip needs about a quarter second at the start of a jump. Allow a little longer to switch, since your board has to come back under you. The rider starts to level out during the last quarter second. In Manual and Pro, an unfinished rotation can still cost you the whole landing.

| Call | What earns it |
| --- | --- |
| ICY | Earn 1,000 points and one skill layer in a live combo. One clean Backdraft pays 1,180 at the Kestrel practice jump. |
| FROSTY | Earn 3,400 points and two layers. Backdraft into Kickout is worth 3,620 on that jump. |
| PEAK | Land a Super, or link at least three tricks with four layers and 9,000 points. |

A layer comes from a deliberate addition like a new grip, a directed rotation or a timed rail transfer. Each new hold counts once per jump. Repeating a move cannot promote the combo. The call uses points in the current chain. When the timer runs out, start fresh. Turning off the announcer, pop-ups or motion effects leaves scoring intact.

Try **Practice Lines → Air link** to learn the switch. **Super session** starts both meters full. Press Special at the center lip and leave enough time to catch the board.

## Reading the race instruments

The progress strip measures completion of the current run, practice line or full Summit Tour.
The speed arc reaches its last tick at 180 km/h. The number continues above that speed.
The gauge below your speed tracks boost. Tap Shift to toggle it in Assisted, or hold Shift in Manual and Pro. Gold shows the percentage left in reserve. During Rush or Surge, cyan shows seconds of free boost. The bar stays visible with reduced motion, which hides the trail. Landing tricks builds the signature gauge, then the pink super gauge.
Focus mode and compact layouts retain the numbers without the large speed arc.
Reduced motion removes the new camera lead and edge streaks.

Both renderers use the same turn and pose calculations. Course light bands are sampled in world
space and baked into the WebGL snow at load. Buildings use one origin for walls and trim.
Static scenery and markings use normalized 16-bit linear colours with 32-bit positions.

## Race start and rider supers

A four-second scout flight shows the opening line and first gap. Use Return or controller A to skip it offline.
Steer left or right in your lane before and during the 3–2–1 lights. Your position carries into the launch.
Time, points and replay sampling begin on green. Private rooms share one server countdown.
Quick retries and practice drills skip the flight.

Once the signature bar is full, choose when to spend it.

- **One bar** — Press Return, RB or Special for your equipped signature. This spends any partial second bar too.
- **Two bars** — Keep cyan full and chain three or four different technical landings to fill pink.
  Try a spin with a flip, a timed grab switch or a press into a jump. The chain timer pauses in ramp
  and rail air. Basic hops and repeating your last paid combo earn no pink charge.
- **Super timing** — Center up at a pink lip or preload Jump on a shorter ramp. Press Return, RB or Special
  at the lip or in the air while the bar is above the pink mark. The move takes 2.12 seconds, plus 0.12
  to catch the board. Committing on a ramp spends both bars. If the snow arrives first, you bail.
  On flat snow both bars stay full. Land the super for five seconds of free boost and 9,600 base points.
- **Practice** — Open Locker → Moves, choose the card marked **Super** and select Practice super.
  This drill starts with both bars full and leaves your equipped signature alone.

| Rider | Super | Gesture and finish |
| --- | --- | --- |
| Nova | Starburst | A kiss, two alternating kicks and a stalled board spin |
| Dom | Mach Cut | A salute, a diving roll and a sharp arm switch |
| Yuna | Nine Lives | Paws up, a cartwheel, a pause and a reverse wheel |
| Monk | Fault Line | Fist tap, two flips with a deck tuck in between, then a punch |
| Elise | Midnight Sun | A crescent reach under a reverse board halo |
| Riley | Amp Crash | A strum followed by a twisting dive |
| Kenneth | Levitation | Palms together, then a cross-legged float over a double board orbit |
| Cosmo | Prism Funk | Two waves down the deck with planted palms and a heel kick |

To hear the combo calls without a run, open **Settings → Sound**. Tap **Test Icy**, **Test Frosty** and **Test Peak** in sequence. The button shows the next preview. One more tap plays mountain radio and returns to Icy.

Run `node scripts/benchmark.js --stress --prizes --supers --grid` to exercise the start cameras and
measure six simultaneous supers on each course. The benchmark covers simulation and scene preparation.
It excludes GPU rendering, DOM, audio and display timing.

## On the mountain

The field guide on the menu continues onto the snow. Look for blue compass banners on **Kestrel Ridge**, orange waveforms on **Ember Canyon**, pink skyline bars on **Prism Heights**, cyan contour lines on **Whiteout Pass** and forked floodlights on **Talgar Lights**. Cyan and gold still mark the two lines at a fork. Violet diamonds mark the hidden entrances.

Each rider has a jacket graphic, a distinct helmet or hood and a signature board. In 3D, board tracks widen when you lean and break on airtime and rails. Watch the crowd cheer, birds bank and an airship drift over Prism. Reduced motion holds the new scenery still and disables the new 3D tracks.

The start lights count down from red **Ready** to yellow **Set** and green **Go**. Quick restarts skip the wait. The clock and race result lock at the line before the short finish animation. Reduced motion skips the roll-out.

## Challenges and hidden lines

- **Set your edge early.** On a fast bend, start turning on the approach and let the board roll flat before changing edges. The painted outside bank gives you room to climb and launch back in. Brake to stay on the wall.
- **Set up a big jump.** Take the bright ice or salt line straight down the chute. Use the rougher shoulders to turn. In Manual or Pro, charge Jump and release between the white stripe and the lip. A straight, fast entry carries you higher. With Assisted controls, tap Jump at the lip.
- **Tuck on the straights.** Hold Up to lower the rider and gain up to 4.6 m/s without spending boost. Hard cuts scrub that gain. Release and press Up again in the air to flip, or preload a flip with a manual jump. Brake to tighten a turn.
- **Link across snow.** With a live combo and boost off, hold C or LB on snow. A tail press trades speed for up to two seconds off the combo clock. It pays no points. Release before the next feature. A fresh, non-repeated scoring move refills the allowance.
- **Carve out of a landing.** Complete a trick off a ramp or rail. Release the spin direction and steer afresh as the board comes down. A clean landing carries speed into that turn for up to 0.8 seconds and extends the combo window by 0.42 seconds. Brake or steer the other way to break out.
- **Find the violet diamonds.** Look to the right on Kestrel Ridge and Whiteout Pass and the left on Ember Canyon, Prism Heights and Talgar Lights near 1,020 m. Take the bank and land a trick off its lip for 1,200 extra base points. Finish the run to save the discovery on the trail map.
- **Race a section.** Choose **Challenges → Ghost race** for a 244 m sprint against the pacer or your own best. **All sections** has eighteen goals per mountain. The daily card rotates at midnight UTC on each mountain.
- **Challenge a friend.** Clear a goal within 30 seconds and select **Copy ghost**. Open the link or use **Challenges → Enter a link** in another compatible copy. A link carries inputs and the starting setup. The receiving game replays the ride locally. A link to a private site still requires site access.

Section records are separate from full runs. Choose Assisted, Manual or Pro before starting a challenge. The choice stays fixed for the replay.

## From a first trick to a full tour

![Kestrel Ridge, Ember Canyon and Prism Heights concept art](../assets/mountains.webp)

Open **Choose course → Practice lines**. The seven courses have 101 lines in all, each with its own local best. Start at **Up next** or choose any line. Clear it to jump directly to the next unfinished skill. Clear the whole mountain to take those moves into Trick Run. These drills never spend your World Tour attempts. Press **R**, gamepad **Y** or **Retry** to skip the countdown and return to the approach. Leaving a paused full run to start a drill ends that run.

| Line | Try it in Assisted | Scoring |
| --- | --- | --- |
| Big Air | Grab off the center ramp, then tap a direction when the lane arrows appear. | Land your trick in the speed or style lane. |
| Edge control | Let the board leave the ramp, grab, then tap a turn when you see Carve. | Carry your edge into the landing. |
| Signature session | Start with full signature power and press Enter near the center ramp. | Land your signature move. |
| Super session | You have two full bars. Use Special on the center lip and leave time to catch the board. | Land your Super. |
| Air link | In the air hold Jump with Trick. Once Backdraft locks, keep Jump held and switch to Boost. | Land both moves in one jump. |
| Double grab | Ride over the middle ramp. Tap Trick just after takeoff, then tap again when the turquoise prompt appears. Add a direction on the second tap to choose a grip. | A clean switch earns 600 base points. One switch per qualifying jump. |
| Press to air | Wait for the rail, then hold left for a tail press or right for a nose press. When the name changes, tap Jump, then hold Trick in the air. | Lock a press for 360 base points. Pop out and land a trick for 480 more before multipliers. |
| Skyline Express | Steer left and boost onto the gold rail at 98 km/h or faster. Stay on until the end. | Earn the elevated grind and an exit burst. |
| Cliff jump | Ride between the pink flags straight over the roof and land below the cliff. | Earn 500 base points for a clean clearance in practice. Check your height and airtime at the finish. |
| High wire | Line up with the gold jump and ride off without boosting. | Land on the suspended cable for a boost refill and hold the grind to score. |
| Gap jumps | Choose a named gap. Boost straight onto the gap ramp and tap Trick in the air. Land beyond the flags. | A clean trick adds 25 base points per metre of gap. A short landing ends the chain and the rescue net gets you back on course. |

In Manual or Pro, hold Grab for the first grip. Release it and tap again in the switch window. On the rail, charge Jump and release to pop out, then start your trick. During the switch, tap left for Tail, right for Nose, up for Indy or down for Melon. A neutral tap or a repeated grip picks a different one for you. A quick tap selects the grip. Continuing to hold a direction can start a rotation.

**Summit Tour** links Kestrel Ridge, Ember Canyon, Prism Heights, Whiteout Pass and Talgar Lights for a 28.8 km score attack. Speed, boost, signature power and score carry between mountains. Each stage starts a fresh trick chain. Switch grips on Kestrel, link a press to an air trick on Ember, finish Skyline on Prism, land a gap trick on Whiteout and land a signature on Talgar for 5,000 bonus points each. Restarting resets the whole tour. The five-mountain tour has its own record. Earlier tour records remain in your save. Practice and tours leave career stamps, race ghosts and solo records untouched.

## Pick a line

**Aim for the gold stripe.** Set the edge before the first blue gate. Change edges as you clear it, then aim for the second stripe. You can still get a clean line through the blue flags if you miss the center. Braking or crashing cancels the extra speed.

**Ride a launch rail.** Each mountain has three long, curved rails with raised gold exits. Ride to the end for automatic air. For extra height, release Trick first and use Jump alone on the gold. In Manual or Pro, charge Jump ahead of the gold and release there.

**Add a grind trick.** Tap Trick to lock a Bluntslide for 480 base points. Use Jump and Trick together for Crossbow, worth 1,250 instead. Tap either combo early enough to finish the pose. Releasing the buttons keeps you grinding. Only your best trick pays on each rail.

**Try the Cutback.** The first entry under Practice lines takes you straight to the new route. Pass both violet gates on snow, turning across the slope immediately after the first gate. Hold left or right to press as the board catches the rail. Change sides at the cyan paint and hold until the press switches. On gold, tap Jump in Assisted or release a charged Jump in Manual or Pro. A clean exit adds 1,500 base points and carries speed for up to 2.4 seconds.

**Try a switch transfer.** Take the low tunnel at the final fork. Switch your press on cyan, pop on gold and land on the second rail for 2,000 base points. A regular transfer still pays 1,250. A rail you drift onto is a free slide until you press, trick or pop.


At 266 m, 1,198 m, 2,050 m, 4,650 m, 5,016 m and 5,504 m, each course splits into two paths. The signs appear 98 m ahead. Steer to the side you want before the split. Once you pass the divider, the paths stay separate until they merge. Rollers change speed, turns bank and loose snow near the edges slows the board.

- **High** rewards landing a trick off the ramp with 700 extra base points once per fork. Try **Kestrel Ridge → Trail map → Fir Crest**. In Assisted, tap Trick just after takeoff, then again at the switch prompt.
- **Low** rewards weaving between the blue posts. The first gate you clear adds 8 boost. Clear both for 25 more and a longer burst of speed.

After 1,920 m, each mountain has one more objective. Skim two pines in Cedar Hollow, hit two pads at 108 km/h in Sunstrike, press two rails in Night Market, land a grab switch from a ramp in Glacier Run or land two tricks in Medeu Bowl. Each pays 1,800 points in Trick Run and adds 12 boost.

Select any of the 84 routes on the **Trail map** to practice a short section. Clear its objective to set a practice time. Choose the opposite branch after a run to compare the two approaches. Complete a solo Race or Trick Run, or save a cup round, to mark routes explored and objectives mastered on the map. Practice records are separate.

## Championships and gear

Choose **Downhill** for four races, **Freestyle** for four Trick Runs or **Peak** for all eight events. These championships retain the original four mountains to preserve saved seasons and title progress. Each rider can pursue all three cups at once. A win in a solo Race or a saved cup race earns a jacket. Three wins unlock a second one. A prior Race win badge counts as one win. Win Peak for the champion jacket, Downhill for the speed board and Freestyle for the trick board. Each rider also has a mastery board. Master two routes, land a three-part combo and switch grips after an Apex in completed solo runs or saved Cup rounds. There are 36 rider-specific prizes. The Peak Cup jacket adds one point to the rider’s lowest base rating. Read the last row of boards from left to right. Your mastery board adds **+1 Boost**, Northstar adds **+1 Turn** and Goldwing adds **+1 Air**. A board can push a base 10 to 11. Board and jacket bonuses stack. The same Cup titles and mastery goals apply to returning players.

Each mountain has six objectives. The last two reward a cliff landing and a super in the final sector. On Kestrel, land a ramp trick, carve out of a trick and finally carve out of a gap trick. Ember asks for a speed pad, two gates and a 108 km/h gap trick. On Prism, ride a rail, press and then link a press to an aerial. Whiteout builds from switching grabs to a gap trick and finally tricking both Icefall and Last Light. Talgar asks you to land a ramp trick, grind the east traverse and land a gap trick. The Trail map records objectives across completed solo runs and saved Cup rounds. Each objective pays once per run. Trick Run awards 350, 700, 1,400, 1,800, 2,300 and 3,200 points respectively. The last five also give 12 boost in either mode. Practice and online runs skip these bonuses.

### Peak Cup

Every rider has a separate saved season. Solo play uses the equipped ratings in the Locker. Ride one Race and one Trick Run per Cup mountain, ending with a race on Whiteout Pass. The original first six round results carry forward. In Race, anyone still on the hill at your finish is ranked by distance. In Trick Run, beat five fixed rival scores. Matching a rival's score wins the tie.

First through sixth place earn 12, 9, 7, 5, 3 and 1 point respectively. The most recent placing breaks a tie in the standings. Retry a round as often as you like before selecting **Save round** or **Save final**. The highest total wins the cup. Progress saves in this browser when local storage is available. Cup rounds leave solo records and ghosts intact.

## Private races

1. Open the same server on each device. Choose a rider and gear. The host sets the mountain and lighting.
2. Choose **Online race** and **Create private room**. Share the eight-character code privately. Other players enter it under **Join**. A code does not grant access to a restricted site.
3. The host chooses **Start race** once at least two people have joined. The countdown starts together. Races use full speed, with the usual assist and motion settings. Press Esc or the exit button twice to leave. A shared race keeps moving while another tab is active.

The standalone server listens on loopback by default. For a trusted local network, run `HOST=0.0.0.0 PORT=8000 npm start` and use the host’s LAN address on every device. For internet play use one shared Node process behind HTTPS. Static hosting and opening the HTML file support offline modes only.

The standalone server stores temporary seats, appearance, race updates and finish times in memory. Restarting it clears rooms. Invites expire after 15 minutes, with time reserved for a race already underway. An inactive seat times out after 25 seconds. If the host leaves the lobby, the next rider takes over. Start a new room to play again. These are casual races. Clients simulate movement, the relay bounds incoming updates and shares standings. Online runs do not award career badges or change local bests.

## Mountains and locker

Choose **Choose course** and select a thumbnail, swipe the map or press left and right to preview. **Select course** confirms the destination. Back or Escape discards the preview. Gold branches are the high trick lines, cyan branches are the low boost lines and orange diamonds identify gaps. **Trail map** lets you practice either branch. The illustrated settings take inspiration from these freeride venues. The routes, conditions and difficulty grades are fictional.

- Kestrel Ridge — [Bec des Rosses, Verbier, Switzerland](https://www.freerideworldtour.com/events/2026-yeti-xtreme-verbier/)
- Ember Canyon — [Santa Teresa, El Colorado, Chile](https://www.freerideworldtour.com/news-videos/this-august-freeride-takes-over-el-colorado/)
- Prism Heights — [Nordkette, Innsbruck, Austria](https://www.innsbruck.info/en/skiing/freeride/freeride-areas/nordkette.html)
- Whiteout Pass — [The Venue, Haines, Alaska](https://www.freerideworldtour.com/events/2026-yeti-alaska-pro/)
- Talgar Lights — [Shymbulak, Almaty, Kazakhstan](https://shymbulak.com/en/news/436)

The site address and internal Driftline storage keys stay unchanged so existing saves, records and challenge links remain accessible.

Choose the mountain name on the home screen. **Kestrel Ridge** has pine forests and a mix of jumps and rails. **Ember Canyon** adds red cliffs, sweeping bends and wider jumps. **Prism Heights** weaves between illuminated towers with longer grinds. **Whiteout Pass** has a moving blizzard, ice towers and four gaps, including a 68 m crossing above a 12 m drop. **Talgar Lights** runs above the city at blue hour, with three gaps and a hidden Silk Road traverse. **Everest Icefall** adds five gaps and a slippery closing descent. Each has separate times, score records, splits and race ghosts. Complete three mountain stamps on each course. The picker shows a remaining challenge, and the results screen saves completed stamps and shows progress toward the next one. Previous records stay on Kestrel Ridge.

The three stats run from 1 to 10. Boost controls top boost speed, Turn controls response on snow and Air controls ramp airtime. All eight riders start with 22 points. The Locker highlights bonus points with lime diamonds. Online races, practice and challenges use equal handling. Existing local records count toward unlocks.

| Rider | Boost | Turn | Air | Signature | Availability |
| --- | ---: | ---: | ---: | --- | --- |
| Nova 01 | 6 | 7 | 9 | Comet Kick · star jump with a board roll | Starter |
| Dom 02 | 10 | 7 | 5 | Orbit Break · one-handed overhead double spin | Starter |
| Yuna 03 | 5 | 10 | 7 | Catwheel · sideways cartwheel | Finish one Race |
| Monk 04 | 9 | 5 | 8 | Hammer Drop · two-hand deck tuck into a front flip | Score 6,000 in one Trick Run |
| Elise 05 | 8 | 8 | 6 | Eclipse · split kick with an overhead board orbit | Finish a Race on any three mountains |
| Riley 06 | 5 | 8 | 9 | Power Chord · board strum or Stage Dive · corked flip with a board roll | Unlock Elise and win Peak Cup with three different riders |
| Kenneth 07 | 5 | 9 | 8 | Still Water · meditation above the Marea surf deck | Finish a Race on all five original mountains |
| Cosmo 08 | 7 | 6 | 9 | Vinyl Spin · two spins with a quick scratch in the middle | Starter |

Riley counts saved Peak titles in any order. Repeat titles with one rider count once. Downhill and Freestyle wins earn boards but do not count toward Riley. Check **Cup → Peak** for the winners so far.

Select a portrait to see your rider carve into the first jump on the selected mountain. The card plays the signature drill with your jacket, boots, board and move. The camera cuts from the chase view to a slower angle on the trick and returns for the landing. Pause the reel on the rider card. A locked rider opens a preview without changing your selection. **Preview** opens a slow demonstration. Select the move name to replay it. **Practice signature** starts a short run with a full meter for the equipped rider.

On the second split, pick your line before the divider. Follow the cyan gates under the roof for shelter and speed. Choose the gold climb for a roof jump. Line up with the lip, release your jump and land a trick to cash in the high route. The roof is on the left at Kestrel Ridge and on the right on the other six courses.

Open **Locker** to preview any rider, choose between two signatures, pick a jacket and equip a board. Both signatures share timing, scores and the same badge. Choose **Practice signature** to try your pick with a full meter. The home panel shows your equipped board. Open the Locker to browse the Boards tab. Drag the 3D board or choose **Flip board** to inspect either face. Locked boards show their requirements. Previewing a board never changes your ride. Select **Equip** to keep one you own. Each rider starts with a signature board. Pick Nova for the mint comet trails on Starbow, Yuna for the cherry blossoms on Sakura or Riley for the chiseled nose on Razor. Board shape is cosmetic and keeps the same handling bonuses as before. Earn one, three and five different career badges to unlock Wildfire, Glacier and Solar. The five badges are Rush, Skyline, the rider’s signature move, a race win and Trick Run gold. Complete the run to bank them. Drag the rider under **Jackets** to see the back. Compare the three stats before equipping. Use arrow keys or the D-pad to move between tiles, Enter or A to select and Escape or B to go back.

The host welcomes you once on opening the game with Voice on. If your browser waits for a gesture, tap or press a key on the home screen.

**Mountain mix** rotates through Switchback, Sun Dog, Lift Cipher and Sugar Rush. Your mountain sets the opening track. Choose **Classic mix** for the original pair or select any track to keep it playing. The music softens in shade and stays on through takeoff and landing. Wind builds behind it on long jumps. Each rider has a brief musical cue during a signature or super. Landing a super triggers the rider’s own voice. Kenneth calls out “Pura chill!”

**Mountain radio** follows the run from the summit to the lodge. The hosts react to your position at halfway, your moves and your finish. Set **Rider voices**, **Mountain radio** and **Captions** separately. The Voice slider controls both the hosts and riders. The Effects slider controls the sound of the board on packed snow, powder, ice and rails. Audio for this release was generated for the game and edited into tracks, short cues, loops and voice takes.

### Riding display

In **Settings → Display**, choose **Compact** for corner instruments, **Focus** for fewer prompts and splits, or **Large text** for bigger numbers on darker panels. Change these during a run from Pause. The **Speedometer** and **Combo & points pop-ups** switches work independently. The event total, power meters, hazard cues and landing window stay available. Your choices are saved locally and have no effect on scoring or replays.

In **Settings → Controls**, use **Touch opacity** to adjust button backgrounds from 25% to 100%. Labels remain solid. Arch appears alongside Brake in the air. Special becomes Super when both meters fill.

## Forecast, lighting and your personal ghost

The full mountain card shows the forecast and animates the current conditions. Choose **Settings → Lighting** for **Course default** (daylight, sunset, twilight or overcast) or **Night** (aurora or polar night). Visibility changes with the weather. Handling and scoring stay the same. **Reduce motion** stops the card animation.

Set a new personal best in Race to record your line. The next race shows a translucent rider labelled **BEST** and the distance to that run. The ghost fades when you overlap, cannot draft or score and never changes the six-rider standings. Switch off **Personal race ghost** in Settings to hide it. Existing records without replays keep their time until you improve it. The recording stays in the browser and requires storage to persist between sessions.

## Lines worth trying

- **Skyline Express** starts 882 m down the course. After the tunnel, move left and boost onto the wide gold rail at 98 km/h or faster. Stay on for the full 84 m. The blue pad on the right is another way through.
- **Drafting** works against computer rivals and other players in an online room. Follow the same line within 8 m for about half a second for a burst and 12 boost, once per opponent. Overtake within 2.2 seconds for a draft pass. Computer rivals can counterattack.
- **Big Air** starts a practice run with a full signature meter. Press **Shift + Enter** at the pink lip. At the peak, tap left for the blue speed landing (+20 boost) or right for the yellow style landing (+1,200 base points). You have to land a trick in the marked lane to earn either.
- **Tweak** a switch grab on a tall jump by holding the second **X** press for about 0.35 seconds (+400 base points). Release and tap **X** again when **Cork** appears to add an off-axis spin (+950). A fall costs the whole sequence. A fresh first grab just after takeoff earns a separate +480.
- **Upper runout** begins at 1,680 m. Grind into the Timber Bowl jump, take the early lip at Redline Falls, link rails at Neon Transfer or choose a sheltered rail or exposed kicker at Wind Shear. Previous short-course records are archived in the existing save. Personal bests and ghosts start fresh at 5,760 m. Career progress carries over.
- **Cliffs** start after the lower bowl. Line up between the pink flags to fly over the building. Take the blue pad to carve down the steep bypass. Timberline starts with a 28 m drop. Talgar ends with a 56 m drop. Everest reaches 60 m. Both have a long runout for landing.
- **Suspended rails** only connect on descent. Start left on the opening jump at cruising speed, take the gold ramp between the cliffs or ride the center of the second cliff ramp. Boost can carry you beyond the catch zone. Finish rotations before board contact.
- **Trail hazards** include wood crates, blue-banded saplings and fixed yellow pads. All crates break. Trees with blue bands break while boosting or at 32 m/s. A CPU opponent can clear a path. In online races each rider has an independent set of obstacles to keep the course identical regardless of network latency.
- **Race tactics** matter in the extended course. Rivals launch hard, target pads and pick different routes at the headwalls. Carry a paid boost through a pad or a trick burst for extra speed. Cup race pace and trick targets are higher.
- **Rush** grants four seconds of free boost after three different moves in one chain. A scoring landing extends the chain by 5.4 s. Mix rails, spins, flips and grabs for up to 4×. Repeating a flat jump within 4.8 seconds pays 5% of base points rounded to tens and breaks the chain. Ramps and rails still score normally.
- **Close cut** gives you 8 boost for carving just past a padded pine. A clip costs up to 28% of your speed. Watch for wider slalom turns in the last stretch.
- **Banked jumps** give more lift on the high side. Follow each rail’s curve or pop off early to set up the next feature. Your rider’s trails grow as the signature meter fills. Reduce motion switches them off.
- **Rail transfer** rewards landing on a grind rail from above with 10 boost and a grind. Align before takeoff and complete your rotation by the time you reach the rail.
- **Perfect pop** rewards releasing a charged manual jump in the last 2.7 m of a ramp with 35% extra base points. Hold a direction and grab for a different pose. In Trick Run, a gold ring doubles the points on a successful scoring landing. Bronze and silver start at 6,000 and 12,000. Gold and platinum vary by course. See **How to play** on the selected mountain for both targets.
- **Signature** power builds from landed tricks and completed grinds. Bigger scores, perfect takeoffs and varied combos earn more power. Wipeouts, repeated flat hops on cooldown and empty jumps earn none. Boost spends a separate reserve. With the cyan meter full, press **Shift + Return**, Return alone, gamepad **RB** or the touch **Special** button. Use it on snow, on a rail or with more than 1.04 s of air left. Late one-bar presses preserve power. A standard signature pays 2,200 base points on landing and gives a 2.6 s burst. Start early on a ramp with at least 1.78 s of airtime remaining for **Apex**. A clean landing earns 4,000 base points and 3.2 s of free boost. Brake to cancel. Holding one command across successive jumps keeps a reduced base score. Tap on takeoff, switch grips or set a landing edge to link moves. Add a second grab after the board returns for another 600 base points. Each rider can earn five badges across completed runs.
