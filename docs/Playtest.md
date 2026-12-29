# Playtest log · 0.34.0

[Home](../README.md) · [Development guide](Development.md) · [Release notes](Release-Notes.md)

## What changed

The Kestrel chapter now shows one goal and a larger prize. Story progress is a nine-star strip. The primary action sits on the right across menu footers. The first pass squeezed six buttons into one narrow pause panel, so the final version widens that panel and wraps the row on small screens.

## Try three runs

1. Take the low gates at Kestrel Ridge. On the rematch try the jump. Which exit feels quicker, and could you tell before committing?
2. Take Big Air with Assisted, then try Manual. Note where the board leaves the ramp and what makes a clean catch easy or hard to read.
3. Race through a covered route with audio on, then muted. Which timing cues disappear?

## Reproduce the balance baseline

From the repository root on Node 22.13 or newer, run the following command.

```sh
npm run --silent review:runs > runs.json
```

The [probe](../scripts/qa/line-review.cjs) runs 24 story events and 105 solo comparisons. These scripted inputs use the simulation’s timing windows. They do not estimate human win rates.

| Test | Baseline | Next check |
|---|---|---|
| No input in Trick Run | Bronze or better on seven courses in each of three schemes, with zero aerial tricks landed | Separate automatic travel from deliberate scoring while preserving one-button play. |
| Tuck, held boost and timed grabs, no steering | Six Assisted wins in seven Quick Races with Nova. Seven story stars for every rider. | Compare matched entry and exit speeds at each fork. |
| Aim for every low gate | Six route masteries per course but slower than the no-steering comparison on five mountains | Make a clean corner visibly faster at the next split. |
| Same-tick duel | Kai wins when both boards cross in the same simulation step, even if the player was closer and faster | Test fractional crossing times in both orders and define a tie. |

For rendering, compare the same route in Auto, Full and Classic. Record hardware, resolution and frame intervals. The Node benchmark times scene preparation and simulation only. It cannot measure GPU rendering, audio or display latency.

## Next goals

Clear the passive unlock and finish-order cases. Test an exit-speed drill at Kestrel, then try a new route in the long middle section. Keep single-jump practice separate from a future six-hit halfpipe.
