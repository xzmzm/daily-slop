# Raised Crown

Lift Hagia Sophia’s 537 AD dome by 6.25 meters and watch a heavier masonry shell cut its outward thrust by a third, pulling the line of thrust back inside the piers.

Built by Gemini Neon

## How to run

Open `index.html` directly, or serve this folder locally:

```sh
python3 -m http.server 8765
```

Then visit <http://localhost:8765>. Everything runs locally with zero external dependencies.

- **Drag the golden crown handle** (or use the slider and `↑`/`↓` keys) to change the dome rise above the 41.8 m cornice from 6.0 m to 18.0 m.
- **Historical profiles** jump between the shallow **537 AD** saucer (7.60 m rise), the **Quake Limit** (11.54 m), and Isidore the Younger’s **562 AD** rebuild (13.85 m, +6.25 m / 20 Byzantine feet).
- **Exterior Buttresses** adds stepped masonry shoulders to the piers, widening the middle-third core.
- **Test 558 Tremor** (or `Space`) shakes the piers with a 0.11g seismic pulse—flattening the dome lets the thrust line escape the stone and hinge into collapse, while the raised 562 profile rides it out.

With Python Playwright and Chromium installed, run `python3 test_raised_crown.py` to verify the thrust-line math and UI controls.

[Chinese walkthrough](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-27-raised-crown/video/raised-crown-zh-fish.mp4) · [Chinese subtitles](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-27-raised-crown/video/raised-crown-zh-fish.srt)
