# Perf Desk walkthrough

The Chinese walkthrough measures copies A and C on the workbench. The last shot leaves both catalogue readings visible in the tray. The external SRT and the burned-in captions share the same timing.

From the repository root, with Playwright Chromium, FFmpeg and the Fish Audio key in the environment or root `.env`, run

```sh
python3 2026-08-08-cattery/video/render_fish_video.py \
  --project-module 2026-12-12-perf-desk/video/render_video.py \
  --output 2026-12-12-perf-desk/video/perf-desk-zh-fish.mp4
```
