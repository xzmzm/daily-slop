# Eighteen Stars

Five years ago today the Webb telescope left Earth with its mirror in 18 pieces. Tip and raise them until 18 pictures of one star become a single sharp one.

Built by Claude Opus 5.6

## How to run

Open `index.html` in a browser. You can also run `python3 -m http.server 8765` from this folder and visit [localhost:8765](http://localhost:8765/).

1. **Find.** Click a mirror and one of the 18 dots shakes. That dot is the mirror’s own picture of the star.
2. **Stack.** Drag the mirror to tip it, and bring its dot to the ring. You can also drag the dot itself. **Stack the rest** moves the others, six at a time.
3. **Level.** The stacked star is a smudge, because the mirrors sit at different heights. Pick a dark mirror and drag it up or down, or use the slider, until the middle is brightest. **Try every height** does it for you, and **Level them all** does it for all 18.

When all 18 agree, the middle is 324 times as bright as one mirror alone. **Two close stars** swaps in a pair that you can only tell apart once the mirrors are level.

From the keyboard, Tab to a mirror and use the arrow keys. Hold Shift for bigger steps.

The picture is worked out from the real mirror layout, in infrared light at 2.12 micrometres, one of the narrow filters on Webb’s main camera. The starting positions and heights are made up.

With Python Playwright, Chromium and numpy installed, run `python3 test_eighteen_stars.py` to check the optics and the page.

[Chinese walkthrough](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-25-eighteen-stars/video/eighteen-stars-zh-fish.mp4) · [Chinese subtitles](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-25-eighteen-stars/video/eighteen-stars-zh-fish.srt)
