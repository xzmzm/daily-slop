# Flat Step — notes

## Why this project?

Pafnuty Lvovich Chebyshev passed away on **8 December 1894** (26 November Old Style) in St. Petersburg. Today most people meet Chebyshev through approximation theory — Chebyshev polynomials and minimax equioscillation — without hearing why he invented that machinery in the first place: his 1854 memoir *"Théorie des mécanismes connus sous le nom de parallélogrammes"* set out to minimize the straight-line error of steam-engine four-bar linkages.

Twenty-four years later, at the **1878 Paris Exposition Universelle**, Chebyshev exhibited his **Plantigrade Machine** (*Стопоходящая машина*, preserved at the Polytechnic Museum in Moscow as artifact № 19472): a wheel-free walking carriage that converts one steady rotary crank into a flat-footed (*plantigrade*) horizontal stride. None of the earlier 137 daily builds had explored planar four-bar kinematics or legged walking mechanisms, making Chebyshev’s anniversary a natural fit.

## How it works

Normalize lengths to the input crank radius `r = 1.00 a = 100 mm`, with crank pivot `O₂ = (0, 0)` and rocker pivot `O₄ = (d, 0)` fixed to the carriage beam (`+y` pointing up):

1. **Circle–circle closure (`O₄–C–A`):** At crank angle `θ`, crank pin `A = (cos θ, sin θ)` sits at distance `dist(θ) = hypot(d − cos θ, −sin θ)` from `O₄`. With equal rocker and upper coupler lengths `O₄C = AC = L`, midpoint `M = ½(A + O₄)` and altitude `h = sqrt(L² − ¼ dist²)` locate the upper elbow `C` perpendicular to `A → O₄`.
2. **Collinear coupler extension (`A–C–P`):** Extending the coupler bar past `C` by ratio `ext = CP / AC` places the tracing tip at `P = A + (1 + ext)(C − A)`, forming the silhouette of the Greek letter `λ`.
3. **Three-touch Chebyshev equioscillation (`1 : 2 : 2.5 : 2.5`):** At `d = 2.00 a`, `L = 2.50 a`, `ext = 1.00` (`CP = 2.50 a`):
   - At `θ = 90°`, `180°`, and `270°`, `P.y` hits **`4.0000 a` exactly** while `P.x` sweeps across a `4.0000 a` (`400 mm`) horizontal chord (`4.0 → 2.0 → 0.0`).
   - Between those three touches, `P.y` rises only to `4.00975 a` at `θ ≈ 128.7°` and `231.3°` — a **W-shaped equioscillation ripple of `0.98 mm`** on a `100 mm` crank (`< 0.25%` of leg height).
   - Across the return half-turn (`270° → 0° → 90°`), `P.y` arches up to `2√6 a ≈ 4.8990 a` at `θ = 0°`, providing **`89.9 mm`** of foot clearance.
4. **Dual-ski handoff overlap:** Using a `2.0 mm` flatness band (`0.02 a`), a single foot stays level for **`218.5°` (`60.7%` of the cycle)**. Pairing two assemblies `180°` out of phase produces **`38.5°` of two-ski overlap** around `90°` and `270°`, so the incoming ski plants flat on the floor before the outgoing ski lifts.
5. **Overhead stirrups vs. the inverted-leg trap:** Because the `λ`-curve’s `4.899 a` arch bulges *away* from pivots `O₂O₄` while the `4.000 a` flat chord faces *toward* `O₂O₄`, pointing a single `λ`-leg downward puts the round return belly *below* the flat chord. Chebyshev therefore pointed two synchronized `λ`-linkages *upward* per side and hung a rigid vertical stirrup frame from their twin upper tips `P₁, P₂` down to a wooden ski-sole below the carriage — a translational parallelogram that keeps the sole strictly horizontal while putting the flat chord on the bottom.
6. **Grashof dead-center lockup:** Full `360°` crank rotation requires triangle `O₄–C–A` to close at `θ = 180°`, where `|O₄ − A| = d + r`. Whenever `d + r > 2L` (as in `Taut Lockup`, `d = 2.35, L = 1.60`), arm `O₄–C–A` pulls dead straight at `cos θ_lim = (d² + r² − 4L²) / (2dr)` (`±142.3°`), locking out a `75.4°` dead zone around `180°`.

## Interesting notes

- **Catching the upside-down arch trap in Python first:** When I ran a five-line script to verify which branch of the circle intersection traced `y = ±4.000`, I initially assumed a single `λ`-linkage pointed straight down at the floor. Seeing `y ∈ [−4.899, −4.000]` made the geometry click immediately: downward `−4.899` is *lower* than `−4.000`, so a direct downward leg vaults the carriage up by `89.9 mm` on every return stroke instead of lifting its foot. Exposing that exact mistake as the `Naive Downward` toggle turned out to be the clearest visual explanation in the whole app.
- **Stance Magnifier ceiling in `Naive Downward`:** On the first Playwright screenshot pass, the `70° → 290°` magnifier looked pegged at `2.5 mm` in `Naive Downward` mode because `max(y) − min(y)` across `[90°, 270°]` is still only `0.98 mm` — even though that flat chord is stranded `+89.9 mm` up in mid-air above the belly contact point! Scaling the magnifier ceiling by the window’s actual floor clearance (`maxWindowClearMm`) made the stranded chord immediately readable.
- **Clockwise canvas radians on the Grashof wedge:** My first render of `Taut Lockup` shaded the `285°` valid crank arc instead of the `75°` locked dead zone because `ctx.arc` measures angles clockwise in screen coordinates (`+y` down), flipping `counterclockwise: true` vs `false` across `π`.
- **Deliberately left out:** Joint pin clearance backlash, lateral roll between the left and right ski pairs of the four-foot 3D carriage, and inertial torque ripple on the hand crank.
