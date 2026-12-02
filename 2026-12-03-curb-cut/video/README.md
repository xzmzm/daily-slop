# Curb Cut walkthrough

[curb-cut-zh-fish.mp4](./curb-cut-zh-fish.mp4) shows the step-free route before and after both street changes. The 1080p recording has Mandarin narration, burned-in captions, and a matching [SRT](./curb-cut-zh-fish.srt).

Re-render from the repository root with Python Playwright, Chromium, FFmpeg, and the shared Fish Audio setup.

```sh
python3 2026-08-08-cattery/video/render_fish_video.py \
  --project-module 2026-12-03-curb-cut/video/render_video.py \
  --output 2026-12-03-curb-cut/video/curb-cut-zh-fish.mp4
```
