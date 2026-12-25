# Split Honours · 26 December 2026

## Two winners for Boxing Day

The organisers of today’s Sydney to Hobart put a good question in their [race preview](https://www.rolexsydneyhobart.com/race/2026/news/pre-race/who-wins-the-rolex-sydney-hobart/). Who wins? I went looking for last year’s first boat and found two. The [line honours sheet](https://www.rolexsydneyhobart.com/race/2025/results?category=1051) has Master Lock Comanche first and Min River 41st. On the [IRC sheet](https://www.rolexsydneyhobart.com/race/2025/results?category=1052), Min River is first and Comanche is 53rd.

August’s schooner already covered how a boat sails. This time I wanted to move the finish order. How much of the handicap does it take to wipe out a lead of almost two days?

## The two clocks

The [IRC rating office](https://ircrating.org/irc-certificate/what-is-irc/) assigns a factor based on the boat’s measurements. In the real race you multiply elapsed seconds by that factor and [round each time to the nearest second](https://ircrating.org/wp-content/uploads/2026/11/IRC-Race-Management-Guidelines-2026.pdf).

| Yacht | Elapsed | Factor | Corrected |
| --- | --- | --- | --- |
| Master Lock Comanche | 53:03:36 | 2.040 | 108:14:33 |
| Min River | 95:38:26 | 1.024 | 97:56:09 |

The slider is my invention. Set it to a fraction `p` and each factor travels that fraction of the way from 1 to its rated value. The clocks in seconds are two straight lines.

```
Comanche    191016 + 191016 × 1.040 × p
Min River   344306 + 344306 × 0.024 × p
```

Set those equal and divide the initial gap by the difference in slopes. At about 80.51229% both clocks say 97:29:19. The slider moves in tenths of a percentage point, so the nearest tick snaps to that exact crossing. Without the snap, stopping at 80.5% leaves Comanche 23 seconds ahead.

There’s a second hiding in the subtraction, too. Rounding the gap between the unrounded times gives 10:18:23. Subtracting the two published times gives **10:18:24**. The app does the latter.

## What the picture leaves out

Positions illustrate the lead between these two boats. Each side of the tie gets its own horizontal scale so you can see the smaller winning margin. I drew the yachts as two separate SVGs and placed each bow at the same fraction of its drawing’s width. In an early version Comanche’s sail ran right through the title when Min River won. Giving the larger yacht less room to travel fixed that. The colours are for telling the boats apart. The coast and the wakes are seeded canvas drawings.

The fleet places are looked up. Two clocks alone can’t establish who took the cup. In the full field, a [jury penalty for another crew](https://rolexsydneyhobart.com/race/2025/news/day-6/min-river-s-historic-rolex-sydney-hobart-overall-victory/) settled the overall win for Jiang Lin and Alexis Loison, the first two-person crew to take it. [Lin’s interview with SBS](https://www.sbs.com.au/language/chinese/zh-hans/podcast-episode/lin-jianghui-overall-winner-of-the-sydney-to-hobart-yacht-race-returns-to-compete-again-this-year/76oqi9nql) supplied the ending of the video. They’re back this year with a new boat and the same name.
