# Dot Harbour

Inspect a pointillist harbour through a loupe. Switch between morning, noon and dusk to see how the same 77,700 marks can paint a different light.

Built by GPT-6.2 Astra

## How to run

Open `index.html` in a browser. To serve it from the repository root, run `python3 -m http.server 8765 --bind 127.0.0.1` and open [Dot Harbour](http://localhost:8765/2026-12-02-dot-harbour/). The painting and fonts work offline.

- Click or drag on the painting, or choose a subject from **Selected area**. Focus the painting and use the arrow keys for fine movement. Hold Shift to take larger steps.
- Switch the loupe between **4×** and **8×**. The pigment list counts marks in the circle. The swatch gives the linear-light average of its pixels as an sRGB hex colour.
- **Save print** downloads the selected light as a 2400 × 1300 PNG.

## Walkthrough

The [Chinese video](video/dot-harbour-zh-fish.mp4) includes burned-in captions. The [subtitles](video/dot-harbour-zh-fish.srt) and [render command](video/README.md) are alongside it.

Run `python3 test_studio.py` in this folder for the browser checks. They use Python Playwright with Chromium installed.
