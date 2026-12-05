# Off-Center walkthrough video

`off-center-zh-fish.mp4` is the 1920×1080 Chinese walkthrough for the December 6, 2026 project, voiced with Fish Audio (`s2.1-pro-free`) using the shared renderer in `2026-08-08-cattery/video/render_fish_video.py`.

## Re-render

From the repository root (with `FISH_AUDIO_API_KEY` in `.env` or the environment):

```bash
python3 2026-08-08-cattery/video/render_fish_video.py \
  --project-module 2026-12-06-off-center/video/render_video.py \
  --output 2026-12-06-off-center/video/off-center-zh-fish.mp4
```
