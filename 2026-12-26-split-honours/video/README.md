# Split Honours walkthrough

The Chinese walkthrough compares the two official finishes, clicks partway along the slider, then stops the two clocks at 97:29:19. The 1080p video and the SRT use the same caption cues.

Run from the repository root with Python Playwright, Chromium, FFmpeg and the Fish Audio key in the environment or root `.env`.

```sh
python3 2026-08-08-cattery/video/render_fish_video.py \
  --project-module 2026-12-26-split-honours/video/render_video.py \
  --output 2026-12-26-split-honours/video/split-honours-zh-fish.mp4
```
