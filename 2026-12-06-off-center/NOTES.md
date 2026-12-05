# Off-Center — notes

## Why this project?

December 6 is National Microwave Oven Day (alongside Edison’s 1877 phonograph demo and the 1882 transit of Venus). Earlier daily builds had already explored audio grooves (`lathe-cut`, `44100`) and astronomical transits/eclipses, whereas nobody had touched the weirdest piece of everyday wave physics sitting on a kitchen counter: **why putting a bowl dead center on a rotating microwave turntable still leaves the middle lukewarm**.

Most people assume the turntable exists to mix everything uniformly, so they instinctively center the bowl. In reality, a turntable only averages the standing-wave field *around a circle of radius R*. At `R = 0`, the circle collapses to a single stationary point. If that point happens to be a standing-wave node, spinning the bowl for a full minute does literally nothing for its center.

## How it works

A household magnetron runs at `f = 2.45 GHz` (free-space wavelength `λ = c / f ≈ 12.24 cm`). Inside a rectangular metal cavity of dimensions `Lx × Ly × Lz`, standing-wave modes resonate at:

```
f(m, n, p) = (c / 2) * sqrt((m / Lx)² + (n / Ly)² + (p / Lz)²)
```

The model uses a realistic 27-liter countertop cavity (`38.2 × 31.8 × 22.0 cm`):

- **Dominant side-fed mode TE₆₀₁** resonates at `2.451 GHz`. Because `m = 6` is even, `sin(6πx / Lx) = 0` right along `x = 0`, putting a cold node directly on the turntable axle. Its antinodes sit `Lx / 6 = 6.37 cm` apart.
- **Weak cross-mode TE₀₅₁** resonates at `2.453 GHz` (8% weight), plus a 6% diffuse floor standing in for wall scatter and food dielectric perturbation.

Each point `(bx, by)` inside the 9 cm soup bowl (or 24 cm dark chocolate bar) rotates with the turntable at 5 RPM (`ω = 2π / 12 rad/s`, five full turns in 60 s) and integrates the normalized cavity field intensity along its path, starting from `20 °C` and capping soup at boiling (`100 °C`).

In closed form, rotating a 1D standing wave `sin²(kx)` around radius `R` yields the zeroth-order Bessel average:

```
I_bar(R) = 0.5 * (1 - J₀(2kR))
```

At `R = 0`, `J₀(0) = 1`, so the contrast is extreme; as `R` grows toward the turntable rim, `J₀(2kR)` decays like `1 / sqrt(R)`, which is why the radial dose curve in the right-hand panel flattens out once the bowl clears the axle.

## Interesting notes

- **First cavity mistake:** I initially tried a `30.6 × 30.6 × 21.0 cm` cavity with `TM₄₃₀ + TM₃₄₀` (`2.449 GHz`). It had a cold center node, *but* its `sin²(πy / Ly)` envelope fell off toward the front and back walls, and its antinode spacing was `7.65 cm` instead of `~6.1 cm`. Switching to `TE₆₀₁` (`n = 0`, uniform front-to-back) in a `38.2 × 31.8 × 22.0 cm` cavity immediately matched both the textbook `~6.3 cm` hot-spot spacing and the real off-center payoff: moving the 9 cm bowl from `0 cm` to `9 cm` cuts the temperature spread `ΔT` from `47.9 °C` to `21.7 °C` and lifts the bowl center from `32.3 °C` to `68.5 °C`.
- **The bowl-radius threshold:** Setting the bowl at `4.5 cm` offset barely lowers the spread at all because a 9 cm bowl still touches the `R = 0` axle with its inner rim. You have to push the *entire* bowl past the axle (`> 4.5 cm`) for the cold spot to disappear.
- **Why the chocolate-bar speed-of-light trick often overshoots `3.0 × 10⁸ m/s`:** In a finite-height metallic cavity (`Lz = 22 cm`), the vertical wavenumber `kz = π / Lz` stretches the horizontal guide half-wavelength `λg / 2` from `6.12 cm` to `6.37 cm`, so `2df` reads `3.12 × 10⁸ m/s` instead of `3.00 × 10⁸ m/s`. Also, computing the peaks on a 65-column grid initially quantized the caliper to `6.00 cm` until I added 3-point parabolic interpolation.
- **Deliberately left out:** Full 3D FDTD Maxwell solvers, dielectric loading of the food itself (water has `εr ≈ 78` at `2.45 GHz` and penetration depth `~1.5 cm`, which also creates edge-heating in thick dishes), and convective stirring inside liquid soup.
