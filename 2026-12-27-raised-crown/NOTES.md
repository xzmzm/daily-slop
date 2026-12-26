# Raised Crown — Notes

## Why this project?

On **December 27, 537**, Emperor Justinian consecrated Hagia Sophia in Constantinople. Its original central dome, designed by Anthemius of Tralles and Isidore of Miletus, spanned nearly 32 meters over a square bay on four pendentives—and it was astonishingly flat. The piers began leaning outward almost immediately, and after a series of earthquakes culminating in 558, the eastern half of the dome collapsed into the nave.

When Isidore the Younger rebuilt the dome in 562, his decisive move sounds counterintuitive at first: he made the dome **6.25 meters (20 Byzantine feet) taller**—which made the brick shell roughly 40% *heavier*. Yet making the dome heavier and taller was precisely what saved it. Steeper geometry redirects weight downward instead of sideways, cutting the horizontal outward thrust by a third. That single geometric trade-off—adding mass to reduce push—is the whole app.

## How it works

The solver in `physics.js` uses **Jacques Heyman’s masonry lune (orange-slice) method**:

1. **Meridian geometry:** For a clear span of `31.8 m` (half-span `a = 15.9 m`) and rise `h <= a`, the dome is a true spherical cap of radius `R = (a² + h²) / (2h)`. Above `h = a`, it transitions smoothly to a prolate elliptical meridian so steep/pointed profiles stay continuous.
2. **40-rib lune weights:** Hagia Sophia’s dome has 40 ribs and 40 clerestory windows around its base, which naturally interrupt circumferential hoop tension near the springing. Dividing the dome into 40 thin meridional wedges and 32 voussoir segments along each meridian gives each segment weight `dW = r · Δθ · t · ds · ρ` (`ρ = 1.80 t/m³` for lightweight Byzantine brick and thick mortar).
3. **Minimum horizontal thrust:** Unreinforced masonry carries compression well and tension poorly, so equilibrium requires a compressive **line of thrust** that stays inside the brick thickness. Starting near the crown extrados `y₀`, the thrust line drops by `y(k) = y₀ + M_k / H`, where `M_k` is the overturning moment of all segments above joint `k`. Taking `H_min = max_k (M_k / (y_intrados(k) - y₀))` yields the exact minimum outward thrust that keeps the thrust line inside the shell.
4. **Pier equilibrium and 558 tremor:** Below the 41.8 m springing cornice, the pier’s own ashlar dead weight `W_p(z)` bends the thrust line back toward vertical:
   `x_thrust(z) = (V_dome · x_spring + H · z + W_p(z) · x_cg(z)) / (V_dome + W_p(z))`.
   Adding stepped exterior buttresses widens both the pier footprint and its stabilizing dead load. During the 0.11g seismic pulse, lateral inertial force pushes the leeward thrust line outward; if it crosses the outer pier face (`margin < 0`), the masonry hinges open and the voussoir blocks drop under gravity.

## Interesting notes

- **Calibrating the 21-year survival of 537 AD:** In my first pass, the pier dead-load per lune was set to `415 t`, which made even the flat 537 dome sit comfortably inside the piers (`+1.85 m`). Dropping it to `195 t` went too far the other way and collapsed the unbuttressed 562 dome in the tremor. Settling on `235 t` per lune with a `7.8 m` base pier and `0.11g` tremor hits the historical sweet spot: the 537 dome stands statically on the razor’s edge (`+0.89 m`, outside the middle third—matching the real piers leaning outward for 21 years), fails in the 558 quake (`-1.01 m`), and sets the quake-survival threshold at `11.54 m`, comfortably below the 562 rebuild at `13.85 m`.
- **The paradox in two numbers:** Moving from `7.60 m` (537) to `13.85 m` (562) raises the brick shell weight from `1,761 t` to `2,505 t` (+42%), while cutting total radial outward thrust from `959 t` down to `640 t` (−33%) and halving the thrust angle from `28.6°` to `14.3°`.
- **Left out of scope:** Full 3D finite-element modeling of the four pendentives, east/west semi-domes, and mortar creep over centuries. A 2D meridional cross-section keeps the thrust-line geometry immediately legible when you grab the crown and lift it.
