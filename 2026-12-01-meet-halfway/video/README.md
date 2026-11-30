# Meet Halfway video

The 1920×1080 Chinese demo digs four plans with the same crews. Stations on one wall end 3.92 m apart. Cutting the sights to 100 m still leaves 3.25 m. Zigzagging between walls gets to 74 cm, and four gyro checks per side bring it to 14 cm. Captions are burned into the MP4, and the same captions ship as a separate `.srt`.

From the workspace root, with the Fish Audio key in the root `.env` or shell environment:

```sh
python3 2026-08-08-cattery/video/render_fish_video.py \
  --project-module 2026-12-01-meet-halfway/video/render_video.py \
  --output 2026-12-01-meet-halfway/video/meet-halfway-zh-fish.mp4
```

The adapter drives digging through `__mh.advance(seconds)`. `dig_to(second)` spreads the remaining dig evenly over the frames before that caption, so each breakthrough lands on its line.
