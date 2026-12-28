# Driftline 0.9.0 · Course rendering and release checks

## What to play

Choose **Whiteout Pass**, open **Change mountain → Practice lines**, then pick **Cold Front**. Take the orange jump, tap Trick in the air and aim past the cyan flags. A clean trick across the 52 m gap adds 1,300 base points. For a harder line, land Icefall on the left, then carve right and boost onto Last Light. There is a continuous snow route around every gap.

| Mountain | Default conditions | Practice crossings (span / vertical drop) |
| --- | --- | --- |
| Kestrel Ridge | Flurries, −4°C, 12 km/h | Pine Falls 36 / 5 m · Mill Creek 44 / 6 m |
| Ember Canyon | Dry gusts, −1°C, 26 km/h | Sun Chasm 44 / 7 m · Outlaw Gulch 52 / 9 m |
| Prism Heights | Light snow, −6°C, 8 km/h | Skywell 48 / 6 m · Neon Divide 56 / 8 m |
| Whiteout Pass | Blizzard, −19°C, 64 km/h | Cold Front 52 / 8 m · Icefall 56 / 10 m · Last Light 68 / 12 m |

The forecast describes the game world. Its controls live in Settings. The menu disables weather animation during a run, under an open dialog and when reduced motion is enabled. The four-mountain Summit Tour tracks its own record. The first six Peak Cup rounds remain in their original order. Older recorded ghosts can take lines that no longer exist at new gaps, so use fresh runs when comparing times across versions.

## Design decisions

- [Course data](../src/courses.js) defines the bends, elevation, weather, route names and gap dimensions. [Ride](../src/ride.js) samples terrain once per course, applies the same drop under the bypass and the flight path, and updates rider motion at 120 Hz. Assisted or manual input determines the trick. Only a clean landing pays the bonus. The net recovers a short jump with one fall.
- [Festival](../src/festival.js) samples the storm by course and distance. The tunnel shelters the rider. [WebGL](../src/alpine.js) places the storm particles in an instanced mesh. [Classic](../src/world.js) draws the corresponding weather with Canvas 2D. Rendering choices leave physics, scoring and recorded input unchanged.
- The home screen and race use local WebP images. Each preview fills the card, with moving layers for snow or gusts. Only the route plot, forecast and actions remain over the picture. The four cards and three new panoramas together add about 904 KiB. No new shipping dependencies.
- With full boost, the original Whiteout finish could cut off the fastest riders' last trick. Moving Icefall to 1,426 m and Last Light to 1,540 m gave the final approach more room. The test suite covers the two jumps in sequence and a fully boosted finish with all five riders.
- Reduced the value of repeated flat hops within 4.8 seconds from 12% to 5% of base points. In a fixed test for all 20 rider/course pairs, tapping at takeoff now scores more and finishes sooner than tapping every third of a second. These scripted runs are a regression check. Human playtesting should assess difficulty and how well the feedback explains the result.

## Measurements

These are separate tests. WebGL captures and the race opener used Chromium 149 at 1280 × 720 with ANGLE SwiftShader, which renders on the CPU. The browser run used full quality for nine seconds per course, covering 244–256 m. Prism used Night, the others used course defaults. The fixed frames include the final Whiteout ramp placement. The opener was measured before the final adjustment at the far end of the course.

| Course | Spector.js capture at | Indexed draws | Fixed scene CPU submission p95 | Full run CPU test p95 | Opener FPS | Opener frame interval p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Kestrel | 28 m | 34 | 3.5 ms | 0.797 ms | 12.6 | 202.5 ms |
| Ember | 390 m | 32 | 2.7 ms | 0.902 ms | 14.7 | 165.8 ms |
| Prism | 820 m | 37 | 4.1 ms | 0.647 ms | 15.7 | 122.3 ms |
| Whiteout | 1,405 m | 34 | 3.0 ms | 1.011 ms | 16.3 | 118.5 ms |

The CPU test uses two simulation steps and a scene update with a stand-in renderer. Four of 12,036 samples exceeded 16.67 ms. In the separate captures, only 18–22 of 40 GPU timer queries per course resolved. Browser frame intervals include presentation and show the 60 Hz budget was missed in software. Small submission times alone cannot establish smooth frame delivery on a device.

## Repeat the checks

Use Node 22.13 or later. The simulation tests need no package installation.

```sh
npm run check
npm run balance
npm run benchmark
```

Optional browser tools run only during development.

```sh
npm install --no-save --package-lock=false playwright@1.62.1 spectorjs@0.9.33 stats-gl@4.2.3
npx playwright install chromium
npm run verify:courses
npm run profile
SECONDS_PER_RUN=9 npm run benchmark:browser
```

The browser check cycles through all forecasts, decodes the images, verifies card layout and reduced motion, saves Night, reloads and lands a trick on Cold Front in Classic and full-quality 3D. Set CHROMIUM_PATH to choose a browser executable. Use SOFTWARE_GL=1 for a software-rendered check.

For a release decision, run HEADED=1 with hardware acceleration and record the GPU and actual drawing-buffer size. Compare Full quality and Auto on the same devices. Include a cold run and three repeats with six riders, a ghost, the Whiteout tunnel exit and final jumps. Inspect p95 and p99 frame times against 16.67 ms, count frames over 25 ms and log any renderer changes. Check readability and input timing on a phone. See the [release checklist](Release-2027.md).

## Open-source research

| Source | How it helps Driftline |
| --- | --- |
| [Bruno Simon, folio-2025](https://github.com/brunosimon/folio-2025) | The documented update order links weather, wind, snow and tracks. Use a shared weather sample for visible effects, with replay and scoring driven independently. |
| [Shredle](https://github.com/edabot/shredle/blob/main/README.md) | A seeded snowboard racer separates simulation and drawing and provides browser checks. Use its approach to test any future seeded daily route across devices. |
| [Cold Meridian](https://github.com/JasonMichalas/cold-meridian/blob/main/README.md) | A panorama and layered ridges create depth behind nearby terrain. A useful next experiment is a parallax ridge behind the canyon walls with a fixed draw budget. |
| [Snowline Descent](https://github.com/mystery-hhh/snowline-descent/blob/main/README.md) | Compare how it separates game logic from materials and sky rendering before splitting the larger scene module. |
| [Spector.js](https://github.com/BabylonJS/Spector.js), [stats-gl](https://github.com/RenaudRohlinger/stats-gl) and [Playwright](https://github.com/microsoft/playwright) | Used here to inspect draw calls, measure submission and test the real browser flow. |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) and [glTF Transform](https://github.com/donmccurdy/glTF-Transform) | Keep mesh processing offline. Compare memory and draw counts before adding higher-detail assets. |
| [Pascal Editor](https://github.com/pascalorg/editor) | An [indexed X discussion](https://x.com/i/trending/2035719606460194946) led to this browser building editor. Consider it for prototyping a resort station outside the game. Its performance on Driftline is untested. |

GitHub project descriptions and code organization informed these suggestions. The X result was a topic summary. Individual posts could not be verified. No outside game art or code from the example games was imported for this update.
