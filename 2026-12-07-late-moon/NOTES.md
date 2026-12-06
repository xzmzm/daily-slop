# Late Moon — notes

## Why this project?

December 7, 2026 is the exact **350th anniversary** of Ole Rømer’s one-page paper *"Démonstration touchant le mouvement de la lumière"*, published in *Journal des sçavans* on 7 December 1676 — the first quantitative proof in human history that light travels at a finite speed rather than instantaneously.

Earlier daily builds had ray-traced Galileo’s telescope lenses (`galileos-tube`) and hunted exoplanet Doppler shifts (`wobble-hunter`), while none had touched the geometrical clockwork behind Rømer’s Paris Observatory argument: why a single 42.5-hour orbit of Io barely slips by ~14 seconds, why stacking dozens of orbits turns that sliver into a 10-to-17-minute schedule failure, and why Jupiter’s own bulk forces you to watch *emersions* on the way out and *immersions* on the way back.

## How it works

In the synodic frame centered on the Sun `A`, Jupiter `B` sits on the `+x` axis at `R_J = 5.203 AU` while Earth orbits at `R_E = 1.000 AU` with synodic period:

```
P_syn = 1 / (1 / P_E - 1 / P_J) ≈ 398.88 days
```

At synodic angle `φ` measured from opposition `E` (`φ = 0°`), the Earth–Jupiter distance is:

```
d(φ) = sqrt(R_J² + R_E² - 2 * R_J * R_E * cos(φ))
```

- **Cumulative lag `O − C`:** Calibrating an eclipse timetable at opposition (`d_min = R_J − R_E = 4.203 AU`) sets zero lag there. At any other orbital phase, light must cross an extra distance `Δd(φ) = d(φ) − d_min`, up to `2.000 AU` at conjunction `H` (`φ = 180°`). That adds `+16m 38s` (`998 s`) at modern `c = 299,792.458 km/s`, `+22m 00s` (`1,320 s`) under Rømer’s 1676 estimate, and `0 s` under Descartes and Cassini’s instantaneous-light hypothesis.
- **Per-orbit period stretch:** Over one true synodic revolution of Io (`T₀ = 42h 27m 33.5s`, `Δφ ≈ 1.597°`), Earth’s distance changes by `d(φ + Δφ) − d(φ)`. Near quadrature (`φ ≈ 79°`), each orbit appears `+13.9 s` longer when Earth recedes and `−13.9 s` shorter when Earth approaches (`±18.4 s` under Rømer’s 22-minute scale).
- **Shadow-cone occultation (`C` vs `D`):** At Io’s orbital radius (`r_Io = 5.90 R_J`), Earth’s phase angle `α = arcsin(R_E sin(φ) / d(φ))` shifts Jupiter’s shadow cone laterally by `r_Io sin(α)` in Jupiter radii. After opposition (`0° < φ < 180°`, evening sky), the cone tilts east (`+x`), exposing shadow exit **Emersion `D`** while Jupiter’s body blocks entry `C`. Before opposition (`180° < φ < 360°`, morning sky), the cone tilts west (`−x`), exposing **Immersion `C`** and hiding `D`.

## Interesting notes

- **Canvas IDL reflection trap:** The first browser render crashed all three `<canvas>` elements after five animation frames. Calling `canvas.getAttribute('width')` inside `setupHiDpi()` looked safe until `canvas.width = Math.round(w * dpr)` reflected the scaled buffer width straight back into the HTML `width` attribute — doubling the backing store (`650 → 1300 → 2600 → 5200 → 10400 → 20800`) on every frame! Caching the initial logical dimensions once in a `Map` fixed it immediately.
- **Fitting Io inside the exposed umbra wedge:** At `φ = 96°` (9 November 1676), Jupiter’s phase angle `α ≈ 10.6°` shifts the far shadow edge `D` to `2.07 R_J` east of Jupiter’s center — leaving a `1.07 R_J` (`~30 px`) dark corridor outside Jupiter’s `1.00 R_J` limb. My first eyepiece magnification (`3.2 px/min`) pushed Io `32 px` inward at the `17:25:45` timetable mark, tucking it `2 px` behind Jupiter’s solid limb instead of showing it inside the exposed shadow. Tuning the eyepiece schematic scale to `2.15 px/min` keeps `Io in shadow` visibly inside the dark corridor at `0.0 min` while still separating `Io (seen)` and `Table c=∞` cleanly by `~22 px` after emersion.
- **Why 5:35:45 on 9 November 1676 was early evening, not dawn:** Secondary accounts often print `5:35:45 a.m.`, forgetting that 17th-century Paris astronomical days started at *noon*. Following a July opposition, Jupiter in November sits in the western evening sky after sunset (`17:35:45` civil time), which is why our eyepiece clock displays `17:25:45` vs `17:35:42`.
- **Deliberately left out:** Orbital eccentricities of Earth (`e = 0.0167`) and Jupiter (`e = 0.0489`), mutual perturbations from Europa and Ganymede’s 4:2:1 Laplace resonance, and atmospheric refraction at low Paris horizon altitudes.
