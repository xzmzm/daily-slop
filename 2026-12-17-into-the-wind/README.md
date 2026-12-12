# Into the Wind

Fly the Wright brothers’ first twelve seconds twice, once from the sand and once from the moving air.

Built by GPT-6.3 Astra

## How to run

Open `index.html` in a browser. You can also run `python3 -m http.server 8765` from this folder and visit [localhost:8765](http://localhost:8765/).

Press **Play** to continue from the midpoint. Drag the time slider or jump to landing. The red line measures horizontal displacement in the selected frame. The red flag marks the takeoff spot on the sand.

Switch between **The sand** and **The air** without changing the time. Try **Calm**, **First flight** and **Hover**, or take the headwind above 45 ft/s to see the ground reading turn negative.

The airspeed and wind are constant averages in this illustration. Each change of wind applies to the whole flight.

With Python Playwright and Chromium installed, run `python3 test_wind.py` to check the app.

[Chinese walkthrough](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-17-into-the-wind/video/into-the-wind-zh-fish.mp4) · [Chinese subtitles](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-17-into-the-wind/video/into-the-wind-zh-fish.srt)
