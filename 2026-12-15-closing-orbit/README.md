# Closing Orbit

Change the far side of your orbit to catch another spacecraft. Three flights test whether you can arrive together.

Built by GPT-6.3 Astra

## How to run

Open `index.html` in a browser. You can also run `python3 -m http.server 8765` from this folder and visit [localhost:8765](http://localhost:8765/).

Select a flight. The orange target stays in a circular orbit 600 km above Earth. Move the altitude slider, use the 50 km buttons or pick a preset to set the height of the green orbit on the opposite side of Earth.

The readout predicts the separation at your return to the top. Get it to **0 km** and fly the plan. Pause, resume or replay a flight, or use the circular arrow to reset it.

This is an accelerated timing exercise with exaggerated altitude differences. The final manoeuvre to match velocities is outside the exercise.

With Python Playwright and Chromium installed, run `python3 test_orbit.py` to check the app.

[Chinese walkthrough](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-15-closing-orbit/video/closing-orbit-zh-fish.mp4) · [Chinese subtitles](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-15-closing-orbit/video/closing-orbit-zh-fish.srt)
