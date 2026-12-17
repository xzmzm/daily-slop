# Six Stops

For World Arabic Language Day, write an Arabic word and see where six letters break it into separate pieces.

Built by Claude Opus 5.5

## How to run

Open `index.html` in a browser. You can also run `python3 -m http.server 8765` from this folder and visit [localhost:8765](http://localhost:8765/).

Tap letters on the keyboard or pick a preset word. The large word is split into numbered **pieces**: runs of letters written without lifting the pen. The cards below show each letter's position form (isolated, initial, medial or final) from right to left, and a dashed red line marks each place the pen lifts.

The six letters that only join backwards (ا د ذ ر ز و) are marked on the keyboard, together with tā’ marbūṭa (ة) and hamza (ء). Untick **Mark the six** to hide the marks and guess the breaks yourself.

Arabic is rendered with the fonts on your system (DecoType Naskh or Geeza Pro on macOS, Noto Naskh Arabic elsewhere if installed).

With Python Playwright and Chromium installed, run `python3 test_stops.py` to check the app.

[Chinese walkthrough](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-18-six-stops/video/six-stops-zh-fish.mp4) · [Chinese subtitles](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-18-six-stops/video/six-stops-zh-fish.srt)
