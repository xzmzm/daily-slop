# Closing Orbit · 15 December 2026

## A different way to be early

On 15 December 1965 Gemini VI-A caught up with Gemini VII for the first rendezvous in space. NASA’s [account of the two flights](https://www.nasa.gov/missions/gemini/55-years-ago-the-spirit-of-76-the-first-rendezvous-in-space/) describes hours of manoeuvres. I wanted to isolate the part that is hard to picture from a photograph of two spacecraft side by side. A chaser can get ahead of schedule by dropping the far side of its orbit.

The exercises use invented starting angles and a common reference altitude of 600 km. Gemini’s actual sequence was more complicated. The [ESA explanation of catching the ISS](https://blogs.esa.int/orion/2013/06/11/why-does-it-take-so-long-to-rendezvous-with-the-iss/) gives the intuition, and [Phasing Maneuvers](https://orbital-mechanics.space/orbital-maneuvers/phasing-maneuvers.html) describes the return to a shared point.

## Picking a solvable flight

Use a mean Earth radius of 6,371 km and a gravitational parameter of 398,600.4418 km³/s². [ESA’s astrodynamics constants](https://godot.io.esa.int/docs/api_reference/generated/generated/godot.core.constants.html) give the latter and the mean-radius convention.

One end of the chaser’s ellipse is at radius R = 6,971 km. The slider sets the altitude h at the other end, so the semimajor axis a is the average of R and 6,371 + h. Kepler’s period is 2π times the square root of a³ divided by the gravitational parameter. Set h to 600 for the circular target period.

Each challenge starts from a reachable answer. Take one orbit at 300 km, two at 800 km or three at 450 km. Compute the initial lead in turns as laps × (1 − chosen period / target period). A negative lead puts the target behind. The screen rounds the angle to two decimal places and the calculation keeps the full value.

For any new plan, advance the target by the planned elapsed time divided by its period. The chaser returns to the top. The straight-line miss distance is twice R times the absolute sine of half the remaining angle in radians.

## Getting the picture to agree

A true-scale 300 km change in altitude is hard to see on a phone. The drawing stretches the far end of the ellipse and leaves its shared end fixed. For the timing, the app solves Kepler’s equation with four Newton iterations using the physical orbit. A signed eccentricity lets the starting point be either end of the ellipse. The stretched drawing uses the resulting eccentric anomaly.

The objective stops at simultaneous arrival. A spacecraft on an elliptical orbit would still need a burn to match the circular target’s velocity.
