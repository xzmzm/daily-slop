# Eighteen Stars · 25 December 2026

## Why this project?

The James Webb Space Telescope launched on Christmas morning 2021, five years ago today. The part I like best came a few weeks later. Pointed at one star, HD 84406, it sent back a picture with 18 dots in it, one from each mirror segment. The team then had to work out which dot belonged to which mirror, and the way to do that was to move a mirror and look for the dot that moved. That’s already a puzzle, so I built it.

I passed on three others. A Christmas bauble always has the photographer’s reflection in the middle, which is nice but it’s one idea and then it’s over. Seaside rock with letters running through it would have been fun to roll out, but it belongs in August. Halley’s comet was found again on Christmas night 1758, and it would have been the third orbit project this month.

## How it works

Each mirror sends one wave to each pixel. The app adds the 18 waves and squares the result:

```
brightness(u) = | Σ  exp(i·4π·heightⱼ/λ) · exp(−i·k·cⱼ) · shapeⱼ(k − tiltⱼ) |²     k = 2πu/λ
```

- `shape` is the Fourier transform of the segment’s outline. For a hexagon it’s a short formula that adds up the six edges, so there’s no FFT and no grid of mirror samples. The struts’ shadows are cut out of the segments they cross and subtracted the same way.
- `cⱼ` is where the segment sits. The positions come from the table in STScI’s WebbPSF.
- The height counts twice, because light goes down to the mirror and back up. Moving a mirror by λ/2 = 1,060 nm brings its wave back into step, so the slider only covers that much.

Tilting a mirror slides its picture across the sky. Raising it changes nothing about where its light lands, only when. That’s why stacking alone isn’t enough: 18 waves with random timing add up, on average, to 18 times one mirror. In step they give 18² = 324.

**Level them all** goes round the mirrors, putting each at the height where the middle is brightest and leaving the other 17 alone. The best height is always the one that matches the sum of the rest, so this never gets stuck. In 20,000 random starts it took three rounds on average and never more than four to get every mirror within a nanometre. After the first round the middle was already at about 321.

A mirror’s colour shows how much its wave helps the total. Gold is in step and dark brown is working against the rest.

## Interesting notes

- The mirrors catch the same light before and after levelling. A test adds up the whole picture both ways and the totals agree to within 2%. The rest is light that lands outside the frame.
- Errors matter less than I expected at first, then a lot more. Random errors of 20 nm leave the middle at 320, 50 nm at 298 and 100 nm at 233.
- The spikes weren’t drawn. My first close-up was zoomed in too far and showed a pretty snowflake with no spikes at all. Pulling back brought out six arms, plus a faint sideways band that only the top strut can make.
- The first version took two seconds to work out the strut shadows, because it did it for every pixel. A strut’s own pattern is very smooth, so now it’s sampled every fourth pixel and filled in between.
- Picking a different mirror used to add up the other 17 again. Now the app takes the new one out of the total by adding it upside down.
- One test draws the mirror from scratch in numpy, on a 1,200 × 1,200 grid, adds up a wave from every square and compares 41 pixels with the app.
- Simplified: the real dots were blurred and scattered much further apart, over a mosaic of 156 pointings. The real height errors were also too big for this method at first. Webb split the light into colours to measure those (coarse phasing), then worked out the last bit from deliberately defocused pictures. Fine phasing was finished on 11 March 2022.
- Left out: focus, the curve of each segment, the secondary mirror, and any light other than 2.12 micrometres.
