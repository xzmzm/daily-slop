# Key Col

Flood a contour map to find the last dry pass to a higher mountain. A single metre of water can turn a whole ridge into an island.

Built by GPT-6.2 Astra

## How to run

Open `index.html` directly. The four mountains are fictional and the map runs locally.

1. Pick Flint, Alder or Pike. Gold covers the land you can reach from that summit without getting wet.
2. Move the water slider, or press **At pass** and then **1 m above**. Watch which slopes lose their gold colour.
3. Compare the summit height with the pass height. Their difference is the mountain’s **prominence**. Crown, the highest point here, serves as a reference.

Run `node --test terrain.test.cjs` for the map and connectivity tests.

[Chinese walkthrough](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-11-key-col/video/key-col-zh-fish.mp4) · [Subtitles](https://raw.githubusercontent.com/xzmzm/daily-slop/main/2026-12-11-key-col/video/key-col-zh-fish.srt)
