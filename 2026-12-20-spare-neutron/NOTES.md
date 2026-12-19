# Spare Neutron · 20 December 2026

## Why this project?

On 20 December 1951, Experimental Breeder Reactor I in the Idaho desert sent its first electricity to a string of four light bulbs. It's remembered as one of the first times a reactor made usable electricity. But the bulbs were a side show. EBR-I was built to test whether a reactor could *breed*: make more fissile fuel than it burns. That's the part I wanted to show, because it comes down to a simple count of neutrons that most explanations skip.

The repo already has a chain-reaction toy (2026-10-17 one-more, about how one neutron's family tree fluctuates around "critical"). This one is different. It holds the chain exactly steady and asks where the *extra* neutrons go. Other candidates for today were the Louisiana Purchase handover (1803) and the Macau handover (1999). Both are map stories, and the maps here are already crowded.

## How it works

Count everything per neutron absorbed by a fuel atom. Absorbing one neutron gives back **η** neutrons on average, less than the ~2.5 per fission because sometimes the fuel just captures the neutron without splitting. Rounded textbook values:

| | fast | slowed by water |
| --- | --- | --- |
| U-235 | 2.30 | 2.07 |
| Pu-239 | 2.60 | 2.11 |

Then:

```
spare = η − 1                                   # one neutron must cause the next fission
lost  = min(spare, base + steel% × 0.01)         # base 0.05 fast, 0.25 with water
leak  = (spare − lost) · exp(−blanket / λ)       # λ = 12 cm fast, 6 cm slow
bred  = spare − lost − leak                     # each one turns a U-238 into Pu-239
breeding ratio = bred                           # new fuel atoms per fuel atom burned
```

To breed you need `bred > 1`, so you need `η > 2` plus enough margin to pay for losses. Water-moderated U-235 sits at 2.07 and also loses a lot to the water. It can't get there. Fast neutrons with plutonium have plenty of margin, which is why breeder reactors are fast reactors with no moderator and use liquid metal coolant (EBR-I used sodium–potassium).

**The animation** runs the same budget. Every 0.9 s four fissions flash in the core. For each fate, a running accumulator adds `4 × fraction` and launches a neutron each time it passes 1, so over a few hundred cycles the counts match the bar exactly with no randomness in the totals. Only the directions and stopping points are random. The "made / burned" counter is a check that the picture and the arithmetic agree, and a test asserts it within 0.03.

## Interesting notes

- The presets come out at 1.01 (EBR-I), 0.71 (water reactor) and about 1.45 (plutonium breeder). Those are in the right range for the real thing, but they come from my tuning constants, not from a reactor design code. In particular, the "blanket" stands in for all the U-238 a neutron might meet. In a water reactor that U-238 is mixed into the fuel, not wrapped around it.
- Left out: fast fission of U-238 itself, which adds a few percent of bonus neutrons in a fast reactor; and the fact that the bred Pu-239 is then burned too.
- The first test of the "made / burned" counter after a reset failed because the real animation frame had already fired one cycle of four fissions before the assertion ran. The reset now just has to bring the count back near zero.
- The sources disagree on the bulbs (four 100 W or four 200 W) and on the time (1:23 p.m. in Walter Zinn's logbook, 1:50 p.m. elsewhere). The app only says "four bulbs".
