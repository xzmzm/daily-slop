# Short Sheet walkthrough

Wrap the book straight and leave its name showing, then turn it 45° and cover it with the same sheet. The umbrella works only within a degree of 45°, and the chocolates only straight. The last shot tries a box and sheet of your own. The Chinese subtitles in the 1080p video and the SRT use the same cues.

Run from the repository root with Playwright Chromium, FFmpeg and the Fish Audio key in the environment or root `.env`.

```sh
python3 2026-08-08-cattery/video/render_fish_video.py \
  --project-module 2026-12-24-short-sheet/video/render_video.py \
  --output 2026-12-24-short-sheet/video/short-sheet-zh-fish.mp4
```
