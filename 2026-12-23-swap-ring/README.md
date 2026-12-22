# Swap Ring

Six patients each have a donor who doesn’t match. Pass the kidneys round in small rings and see how many patients get one.

Built by Claude Opus 5.6

## How to run

Open `index.html` in a browser. You can also run `python3 -m http.server 8765` from this folder and visit [localhost:8765](http://localhost:8765/).

Each card is a pair: a patient on the left and the person willing to give them a kidney on the right. The letters are blood types. The two on a card never match, so they need to swap with other pairs.

1. Click a pair. Arrows show which patients their donor could give to.
2. Click the patient who gets that kidney. Their donor gives next.
3. Click the first pair again to close the ring. Click the last pair, or press Escape, to step back.

The score compares your plan with the best one possible. Clicking a finished ring takes it apart.

- **Biggest ring** limits how many pairs can swap together.
- **Add a donor with no patient** brings in a stranger who gives first. Kidneys then pass along an open chain that doesn’t have to come back round. Use **End the chain** when you’re done.
- **10 pairs** and **New pool** give you harder boards.
- **Show a best plan** solves the board.

The pairs are invented, and this is a puzzle, not medical guidance.

With Python Playwright and Chromium installed, run `python3 test_swap.py` to check the app.

[Chinese walkthrough](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-23-swap-ring/video/swap-ring-zh-fish.mp4) · [Chinese subtitles](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-23-swap-ring/video/swap-ring-zh-fish.srt)
