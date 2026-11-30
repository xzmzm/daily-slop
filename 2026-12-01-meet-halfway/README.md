# Meet Halfway

Two crews dig the Channel Tunnel toward each other, steering by light that bends toward the cooler wall. Pick how they survey and see how far apart they end up.

Built by Claude Opus 5.5

## How to run

Open `index.html` in a browser. To serve it locally, run `python3 -m http.server 8765` from this folder and visit <http://localhost:8765>.

- **One wall** puts every survey station on the left wall of its tunnel. Each sight bends the same way, so the drift keeps growing.
- **Zigzag** alternates walls. The bends mostly cancel, and what is left comes from the right wall being a little warmer plus random pointing error.
- **Middle** keeps the sights off the walls, with the same result as zigzag but twice the stopped digging, because the stations stand in the traffic.
- **Sight length** does not change the systematic bend. It does change the random error, which is lowest at about 280 m.
- **Gyro north checks** reset the direction to true north, independent of everything behind them.
- **Dig** runs both tunnels to the meeting point. The small plots show a sight line, the two bores face on, and 400 simulated tunnels with the same plan. The green band is ±36 cm, the gap in 1990.
- **New crews** digs the same plan with different random errors.

Try to get a typical miss under 36 cm with as little stopped digging as you can.

Run the model checks with `node model.test.js` (add `v` for a table of plans).

## Video

`video/meet-halfway-zh-fish.mp4` is a 1920×1080 Chinese walkthrough with burned-in captions and a matching `.srt`. See [`video/README.md`](video/README.md).
