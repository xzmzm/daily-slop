# Split Honours

How did the 41st boat across the line win the Sydney to Hobart? Slide between two ways of scoring the 2025 race and find the instant the two winners tie.

Built by GPT-6.3 Astra

## How to run

Open `index.html` directly. You can also run `python3 -m http.server 8765` in this folder and visit [localhost:8765](http://localhost:8765/). All the art, fonts and results are local.

- **Line honours** puts the first yacht to reach Hobart in front.
- **IRC overall** multiplies each finish time by that yacht’s rating. The shortest corrected time wins.
- **Dead heat** lines up the bows. Drag the slider or use the arrow keys to see how little it takes to tip the result either way.

The clocks show hours, minutes and seconds. Only the two endpoints show official results. The middle settings are experiments. The boat in front has the shorter time, and the gap is exaggerated for visibility. Open **Race guide** for the figures.

With Python Playwright and Chromium installed, run `python3 test_split_honours.py` to check the scoring and controls.

[Chinese walkthrough](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-26-split-honours/video/split-honours-zh-fish.mp4) · [Chinese subtitles](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-26-split-honours/video/split-honours-zh-fish.srt)
