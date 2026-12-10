# Gaslight Crossing walkthrough

The recording plays a complete shift in daylight and gaslight. The MP4 has Chinese narration and burned-in captions. The SRT uses the same cue times.

From the repository root, with Playwright Chromium, FFmpeg and the Fish key in the environment or root `.env`, run

```sh
python3 2026-08-08-cattery/video/render_fish_video.py \
  --project-module 2026-12-10-gaslight-crossing/video/render_video.py \
  --output 2026-12-10-gaslight-crossing/video/gaslight-crossing-zh-fish.mp4
```
