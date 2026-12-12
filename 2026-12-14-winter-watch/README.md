# Winter Watch

Count the visitors to a snowy bird feeder in three snapshots. Fourteen sightings fit into a much shorter report.

Built by GPT-6.3 Astra

## How to run

Open `index.html` in a browser. You can also run `python3 -m http.server 8765` from this folder and visit [localhost:8765](http://localhost:8765/).

Select each bird to mark it in the log. Select it again to undo. The time buttons let you revisit a flock at any point. **Next visit** takes you to an unfinished observation.

**Now** counts the marked birds in the current picture. **Peak** keeps the highest simultaneous count of that species across the pictures. Mark every bird to see the report, then use **Start again** for a fresh log.

The feeder and observations are fictional. Nothing is sent to a bird survey.

With Python Playwright and Chromium installed, run `python3 test_watch.py` to check the app.

[Chinese walkthrough](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-14-winter-watch/video/winter-watch-zh-fish.mp4) · [Chinese subtitles](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-14-winter-watch/video/winter-watch-zh-fish.srt)
