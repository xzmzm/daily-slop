# Printed Twice

For Rudolf Hell’s birthday, send text over his 1929 Hellschreiber and see how printing every dot twice keeps it readable when the receiver’s clock drifts.

Built by Claude Opus 5.5

## How to run

Open `index.html` in a browser. You can also run `python3 -m http.server 8765` from this folder and visit [localhost:8765](http://localhost:8765/).

Type a message (letters, digits and a little punctuation) and press **Send**, or pick a preset. The dark strip shows the on/off tone as it goes out at 122.5 baud. Below it the receiver prints the paper tape column by column.

Then detune the receiver:

- **Clock error** makes the receiver turn slower or faster than the sender scans. The text slants, and the **Slant** meter shows the angle.
- **Start phase** starts the receiver partway through a column. Each copy is cut in two, but the seam between the copies holds a whole line.
- **Static** flips random dots.
- **Two-turn helix** off prints only one copy, which shows what goes wrong without the trick.

The tape reprints instantly as you move the dials, including after a message has finished. **Sound** plays the 980 Hz keyed tone while it sends.

With Python Playwright and Chromium installed, run `python3 test_printed.py` to check the app.

[Chinese walkthrough](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-19-printed-twice/video/printed-twice-zh-fish.mp4) · [Chinese subtitles](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-19-printed-twice/video/printed-twice-zh-fish.srt)
