# Printed Twice · 19 December 2026

## Why this project?

Rudolf Hell was born on 19 December 1901. In 1929 he patented the Hellschreiber, a way to send text as a picture: the sender scans each character as a small grid of dots and switches a tone on and off. The receiver doesn't decode anything. It just prints the tone onto moving paper and lets your eyes do the reading. Feld-Hell machines were used by the German army in the Second World War, and radio amateurs still use the mode today.

Other candidates for the date were Albert Michelson’s birthday (1852) and the launch of Transit 5A1, the first working navigation satellite (1962). Transit works by Doppler shift, which this repo has already covered twice (rubin-curve, falling-forever). Michelson’s interferometer was tempting, but the Hellschreiber has a trick I hadn’t seen explained interactively anywhere: it prints everything twice, so the receiver never has to be synchronised.

## How it works

**Sender.** Each character is a 5×7 bitmap, padded with a blank column on each side to 7 columns. Each column is sent as 7 elements, bottom to top. That’s 49 elements per character, and at Feld-Hell’s 122.5 baud it gives exactly 2.5 characters a second.

**Receiver.** The real machine has a spinning helix under the paper. One turn of the helix sweeps one column. The app models it like this: element `k` arrives at time `k`, and the receiver turns one column every `7·(1+e)` elements, where `e` is its clock error. It starts at phase `φ`:

```
s   = k / (7·(1+e)) + φ
col = floor(s)          # which column on the tape
v   = s − col           # how far up the column, 0..1
```

**The trick.** The helix has two turns, so the dot is printed at `v` and again at `v + 1`, on paper two line heights tall. The two copies are always identical. What changes with drift or a late start is where the line breaks inside each copy:

- **Clock error.** `v` creeps by about `e` per column, so the text slants by `atan(7e)`. At 1 % that’s 4°. Text sinking off the bottom of one copy is already coming in at the bottom of the copy above, so reading along the slant you never lose the line.
- **Phase.** Starting late by `φ` lifts every dot. Dots above the top of a copy wrap into the next column at the bottom. Any single copy is cut in two, but the strip between the two copies holds the whole character, skewed by one column at most.

With the helix set to one turn the paper holds a single copy, and both problems simply destroy the text. That’s the comparison the toggle is for.

## Interesting notes

- **My first test was wrong, and that taught me the mechanism.** I expected the two copies to differ once the clocks drifted, and wrote a test for it. They never differ, because both turns of the helix see the same signal at the same moment. Drift changes *where the line breaks*, not *what gets printed*. The test now checks the opposite: the tape changes, the two halves stay pixel-identical.
- I also had the slant wrong in the test: 7 × 1 % is a slope of 0.07, which is 4.0°, not 7°.
- Six glyph strings came out one or two characters off the 35 they need (5×7). A ten-line Python check of string lengths found them faster than reading bitmaps.
- Without a small vertical gap between dots, the stacked copies of HELL 1929 read as “HELL 1383”, because the 9s and 2s merge across the seam. A 1.6 px gap fixed it.
- Real Feld-Hell sends 14 half-height elements per column so that slanted text looks smoother. I kept it at 7 elements to make each dot a visible square. The baud rate and characters per second still match the real numbers.
- Left out: the moving paper itself (on a real tape each column is a slight diagonal), and decoding the text. The whole point is that nothing decodes it.
