# Mountain Radio · 0.51.0

[Playtest](Playtest.md) · [Rider guide](Rider-Guide.md) · [Home](../README.md)

## Hear the new mix

In **Settings → Sound**, cycle **Test Icy** through Frosty, Peak, Radio, Win and Intro. Turn Effects down to isolate the win speech. Raise it to hear the crowd come in behind the host. Choose **First Chair** for a gentler run or **Mountain mix** for rotating tracks.

The host says “Congratulations on winning the race, get ready for the next Peak!” after a first-place race. A personal best, late pass or nine-star sweep can still appear on screen. The win owns the voice channel. Private races wait for the final order. A style victory, a completed trick drill or a second-place qualifying run has its own result.

## What changed

- One original English host for 81 replacement clips and a new welcome. The source takes were generated with OpenAI Sound. Editing included assembling phrases, matching volume, tightening pauses, filtering, a layered vocoder and alternating stereo echoes. The opening announcement has a stronger swell and a longer tail than the race calls. All effects are baked into the clips. The game plays one voice at a time. ICY, FROSTY, That's Peak and the riders' own reactions keep their recordings.
- The crowd uses the game's own applause and cheers, with the opening impacts removed. Its volume follows Effects independently of Mountain Radio. On a win it sits about 16 dB below the voice at default levels in the offline check.
- A playing stream stays audible until the next one starts. The spare deck can prefetch one incoming track in the last ten seconds. Longer natural fades get a longer overlap. A failed load keeps the outgoing track available.
- A short cut around 2.45 kHz makes room for speech. Bass and treble respond to shelter and airtime. Music stays audible over long ramps and drops. A quiet music tail under the result lasts up to 3.8 seconds. Retrying cancels the scheduled pause.
- On a local file URL the two decks use timed element volume instead of the hosted music filters. The stereo effects in the announcer recordings are present in both editions.

## Measurements

The original instrumentals stay in their original encodings. The table uses stereo EBU R128 measurements of the complete files before playback filters or user volume. Each trim brings that track to a nominal −17 LUFS. The menu has its own lower listening level.

| Track | Source LUFS | True peak, dBTP | Playback trim, dB |
| --- | ---: | ---: | ---: |
| Switchback | −16.3 | −3.2 | −0.7 |
| Sun Dog | −15.8 | −2.0 | −1.2 |
| Lift Cipher | −16.4 | −3.3 | −0.6 |
| Sugar Rush | −15.2 | −1.8 | −1.8 |
| Lift Ticket | −16.7 | −4.6 | −0.3 |
| Night Shift | −16.9 | −4.4 | −0.1 |
| Kickflip | −16.4 | −3.6 | −0.6 |
| First Light | −18.3 | −5.6 | +1.3 |
| First Chair | −17.1 | −2.0 | +0.1 |
| Sun Up | −17.8 | −2.5 | +0.8 |

The eight trick accents measured between −16.4 and −14.1 LUFS. Each has its own trim, short attack and release. All 82 newly mastered host files measured between −17.1 and −16.2 LUFS, with true peaks at or below −2.8 dBTP.

An offline check combined each of ten instrumentals with every other instrumental in both orders, using the equal-power curves and track-specific overlaps. The highest stereo sample peak across those 90 transitions was −6.1 dBFS at 75% music and 0.96 drive. These are music-only overlap tests. The menu and pinned tracks have their own routing. Live devices can behave differently during buffering or system interruptions.

## Listening checks for release

1. Start the game with a fresh tab, choose a rider and listen for one welcome. Lower Voice and preview a victory, then turn Effects off. Check that only the cheering goes away.
2. Take a long jump and land a super. Listen for the beat through the wind, then a single combo call. Check the end of one full music rotation.
3. Win a race and quickly open the results. Verify the last word, the applause fade and the return to the menu. Try again with a loss, a trick score and a private room.
4. Repeat with phone speakers, Bluetooth headphones and desktop stereo. Switch tabs and mute mid-fade. Verify actual device autoplay, interruption and latency behavior before a wider release.

## Music candidates for a future session

These are catalog leads. No outside audio was downloaded, licensed or added for this update.

- [elevchyt's jungle and drum & bass pack](https://elevchyt.itch.io/ps1-era-inspired-jungledrum-bass-music-pack-free) offers five tracks with loop versions. The author specifies [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Keep the creator, source and license credit and identify edits.
- [Mettlesmith Music's Race Tracks](https://mettlesmith.itch.io/race-tracks) offers introductions and two intensity loops. Try Azure or Carmine for a lead change or the last part of a close race. Verify terms for shipping music files in a downloadable build and a source repository before integration.
