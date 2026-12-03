# Double Take walkthrough

[Double Take](./double-take-zh-fish.mp4) is a 1080p browser recording with Mandarin narration, burned-in captions, and a matching [SRT](./double-take-zh-fish.srt). It shows A favored against B with one die per side, then B favored when each side rolls two.

Re-render from the repository root with Python Playwright, Chromium, FFmpeg, and the shared Fish Audio setup.

```sh
python3 2026-08-08-cattery/video/render_fish_video.py \
  --project-module 2026-12-04-double-take/video/render_video.py \
  --output 2026-12-04-double-take/video/double-take-zh-fish.mp4
```
