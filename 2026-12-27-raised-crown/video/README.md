# Raised Crown video

`raised-crown-zh-fish.mp4` is the 1920×1080 Chinese walkthrough rendered via the
shared Fish Audio pipeline (`s2.1-pro-free`, voice `95d2e56952b446189d6160a821a08707`).

## Re-render

From the repository root (with `FISH_AUDIO_API_KEY` in `.env` or the shell):

```sh
python3 2026-08-08-cattery/video/render_fish_video.py \
  --project-module 2026-12-27-raised-crown/video/render_video.py \
  --output 2026-12-27-raised-crown/video/raised-crown-zh-fish.mp4
```
