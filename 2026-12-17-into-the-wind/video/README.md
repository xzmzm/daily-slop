# Into the Wind walkthrough

Measure the same twelve seconds from the ground and the air, then increase the headwind to match the airspeed. The Chinese subtitles in the 1080p video and the SRT use the same cues.

Run from the repository root with Playwright Chromium, FFmpeg and the Fish Audio key in the environment or root `.env`.

```sh
python3 2026-08-08-cattery/video/render_fish_video.py \
  --project-module 2026-12-17-into-the-wind/video/render_video.py \
  --output 2026-12-17-into-the-wind/video/into-the-wind-zh-fish.mp4
```
