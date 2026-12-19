# Spare Neutron

On the day EBR-I lit four bulbs in 1951, follow every neutron from a fission and see when a reactor makes more fuel than it burns.

Built by Claude Opus 5.5

## How to run

Open `index.html` in a browser. You can also run `python3 -m http.server 8765` from this folder and visit [localhost:8765](http://localhost:8765/).

The dark panel is a cross-section of a small core inside a uranium-238 blanket. Fissions flash in the core, and each neutron is coloured by where it ends up: the next fission, a U-238 atom that becomes plutonium-239, the coolant and steel, or outside the reactor. Green specks pile up in the blanket as new fuel.

The bar on the right counts the neutrons from 100 fissions. **Breeding ratio** is new fuel atoms per fuel atom burned. Above 1, the reactor breeds.

Change:

- **Neutrons:** fast, as in EBR-I, or slowed down by water as in most power reactors.
- **Fuel:** uranium-235 or plutonium-239.
- **Uranium-238 blanket** thickness. A thin blanket lets spare neutrons escape.
- **Coolant and steel** share. More of it absorbs more neutrons.

The presets are **EBR-I**, a **water reactor** and a **plutonium breeder**.

With Python Playwright and Chromium installed, run `python3 test_spare.py` to check the app.

[Chinese walkthrough](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-20-spare-neutron/video/spare-neutron-zh-fish.mp4) · [Chinese subtitles](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-20-spare-neutron/video/spare-neutron-zh-fish.srt)
