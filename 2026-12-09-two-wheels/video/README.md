# Two Wheels walkthrough

The Chinese recording traces the same house with both wheels, each wheel alone, and both together. The MP4 includes burned-in captions. The SRT uses the same cue times.

From the repository root, with Playwright Chromium, FFmpeg and the Fish key in the environment or root `.env`, run

```sh
python3 2026-08-08-cattery/video/render_fish_video.py \
  --project-module 2026-12-09-two-wheels/video/render_video.py \
  --output 2026-12-09-two-wheels/video/two-wheels-zh-fish.mp4
```
