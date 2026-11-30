# Build notes

## Why this project?

On 1 December 1990 Graham Fagg and Philippe Cozette broke through the last chalk in the Channel Tunnel's service tunnel and shook hands. The breakthrough point was 22.3 km from England and 15.6 km from France. A 50 mm probe hole had already joined the two sides on 30 October. I wanted to know why a tunnel surveyed with good instruments would miss at all, and the answer I liked best was the air: horizontal refraction near the walls, which the literature on the tunnel's gyro control surveys discusses.

Nothing else here is about surveying. The nearest days are `cape-measure` (coastline length) and `through-stone` (muons). Another candidate for the date was Ford's moving assembly line (1913) as a line-balancing game.

## How it works

- **Ray curvature.** Light in air with a sideways temperature gradient *g* follows a curve of curvature `κ = 0.93e-6 × g` per metre, concave toward the cooler side. With 0.01 °C per metre that is a radius of about 100,000 km.
- **Angle at a station.** For a sight of length *s* with curvature running linearly from `c0` to `c1`, the angle between the ray and the straight chord at the near end is `s(c0/3 + c1/6)`. A station turns an angle between a backsight and a foresight, so it gets one such error from each.
- **One wall.** Each station picks up `κs/2 + κs/2 = κs`. After length *L* the heading is wrong by `κL` and the tunnel is off by `κL²/2`. The sight length cancels out: the tunnel follows the light, and 22.3 km gives 2.31 m. The French crew, also on its own left wall, drifts the opposite way on the map by 1.13 m. The two add to 3.44 m, in a 4.8 m bore.
- **Zigzag and middle.** Along a crossing sight the curvature changes sign. The errors alternate, and the remainder is the mean curvature of the two walls. The right wall has 85% of the left's gradient, so 7.5% of the one-wall drift remains (about 26 cm).
- **Random error.** Each angle gets `hypot(0.8″ aim, 0.4 mm/s centring, 0.7″ × (s/300)² haze)`. Short sights mean more stations and worse centring; long ones mean more haze.
- **Gyro.** At evenly spaced stations the heading is replaced by a north reading with 3″ noise, plus the refraction of that one sight. With *G* checks the one-wall drift falls to about `1/(G+1)`.

Typical (median of 400) miss with 250 m sights:

| Plan | Typical miss | Within 36 cm | Stopped |
| --- | --- | --- | --- |
| One wall, no gyro | 3.51 m | 0% | 151 h |
| One wall, 8 gyro checks per side | 39 cm | 41% | 279 h |
| Zigzag, no gyro | 55 cm | 36% | 227 h |
| Zigzag, 2 gyro checks per side | 21 cm | 77% | 259 h |
| Zigzag, 4 gyro checks per side | 14 cm | 90% | 291 h |

## Interesting notes

- I first reached for a gradient of 0.2 °C/m, which sounds tiny. It sends the English drive 46 m sideways. At 0.01 °C/m the miss already fills most of the bore.
- Before writing the model I assumed shorter sights would reduce the refraction error. They don't. In a noise-free run, 100 m and 400 m sights land within 2% of each other, and a test checks that.
- Gyro checks treat the symptom: they stop the drift accumulating but leave the bend in each stretch. Eight per side on one wall costs more stopped time than zigzag with two, and still misses by more.
- A zigzag with no gyro can land within a few centimetres by luck. That is why the 400-tunnel histogram is there. The default seed (175) was chosen because its results sit near the typical values for all three plans used in the video, not a lucky run.
- The published misalignment varies. Two engineering-history sources give 358 mm sideways and 58 mm in height, while Wikipedia gives about 30 cm and 8 cm. One popular article prints 58 *centimetres* vertically, which looks like a unit slip. I use 358 mm as the bar. One of the sources describes it as measured with the machines still about 100 m apart.
- Left out: height, curves in the real alignment, the link from surface control down the shafts, and weighting gyro readings against the traverse instead of replacing it.

Sources: [Wikipedia, Channel Tunnel](https://en.wikipedia.org/wiki/Channel_Tunnel), [Bâtisseurs, Junctions and breakthrough](https://batisseurs-tunnel.com/?p=3845), [slide deck on the tunnel's construction](https://fr.slideshare.net/junaidawally/3-tunnels-tunnel-sous-la-manche-c), [Korittke 1993, Control surveys during the construction of the Channel Tunnel](https://www.springerprofessional.de/en/control-surveys-during-the-construction-of-the-channel-tunnel/13392260), [Leica, tunnel survey case study](https://leica-geosystems.com/case-studies/transportation/light-at-the-end-of-the-tunnel), [Shropshire Star on the handshake](https://shropshirestar.com/news/Features/2020/10/29/from-the-tunnel-of-love-to-a-very-messy-divorce).
