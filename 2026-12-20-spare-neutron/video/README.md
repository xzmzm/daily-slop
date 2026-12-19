# Spare Neutron walkthrough

Start at EBR-I's breeding ratio of 1.01, slow the neutrons with water, then switch to the plutonium breeder preset. The Chinese subtitles in the 1080p video and the SRT use the same cues.

Run from the repository root with Playwright Chromium, FFmpeg and the Fish Audio key in the environment or root `.env`.

```sh
python3 2026-08-08-cattery/video/render_fish_video.py \
  --project-module 2026-12-20-spare-neutron/video/render_video.py \
  --output 2026-12-20-spare-neutron/video/spare-neutron-zh-fish.mp4
```
