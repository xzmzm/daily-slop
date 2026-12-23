# Short Sheet

It’s Christmas Eve and the only paper left is too small. Turn each present on its sheet until it will cover, then fold it up.

Built by Claude Opus 5.6

## How to run

Open `index.html` in a browser. You can also run `python3 -m http.server 8765` from this folder and visit [localhost:8765](http://localhost:8765/).

1. Pick a present.
2. Drag it round on the paper, or use the slider or the angle buttons below.
3. Press **Fold it up**. If any cardboard is left showing, unfold it and try another angle. Drag a folded parcel to look at the other sides.

The chart keeps a dot for every fold you try. **Try every angle** draws the whole curve and tells you which angles work.

**Yours** takes the size of a real box and a real sheet, so you can check before you cut. It gives the smallest sheet for wrapping straight and the smallest square for wrapping at 45°. There’s no overlap in those sizes, so add 2 or 3 cm for tape.

The paper folds in one of two ways, and the app picks whichever covers more. With the box straight on the sheet, the paper can roll round it like a tube with the ends folded in. At any angle, all four sides can come up and over the top, with the corners pleated. A place where the white back of the paper faces out doesn’t count as covered.

With Python Playwright and Chromium installed, run `python3 test_short_sheet.py` to check the folding and the page.

[Chinese walkthrough](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-24-short-sheet/video/short-sheet-zh-fish.mp4) · [Chinese subtitles](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-24-short-sheet/video/short-sheet-zh-fish.srt)
