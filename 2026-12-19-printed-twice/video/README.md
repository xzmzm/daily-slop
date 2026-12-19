# Printed Twice walkthrough

Send HELL 1929, then start the receiver late, slow its clock and take away the second turn of the helix. The Chinese subtitles in the 1080p video and the SRT use the same cues.

Run from the repository root with Playwright Chromium, FFmpeg and the Fish Audio key in the environment or root `.env`.

```sh
python3 2026-08-08-cattery/video/render_fish_video.py \
  --project-module 2026-12-19-printed-twice/video/render_video.py \
  --output 2026-12-19-printed-twice/video/printed-twice-zh-fish.mp4
```
