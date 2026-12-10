# Key Col · December 11

## How much mountain belongs to a summit?

For [International Mountain Day](https://www.un.org/en/observances/international-mountain-day), I wanted a map where the lower peak could win. The [Peakbagger glossary](https://www.peakbagger.com/help/glossary.aspx) describes the key col, the pass that determines a summit’s prominence. Imaginary floodwater makes that pass easy to spot. As the water drops, look for the instant you can walk to higher ground.

Flint is only 1,480 m high. You have to descend 800 m to get off its ridge on the way to a higher summit. Alder reaches 1,840 m, but it shares a high saddle with Crown. You only have to come down 342 m there.

## Finding the pass

The range is a 481 by 321 grid of integer heights. Four sloping surfaces overlap. Each cell takes the highest surface, with sine terms bending the ridges and a quadratic taper carrying the outer slopes down to sea level.

At a given water level, start at the chosen summit and visit dry neighbours to the north, south, east and west. Colour everything reached gold. If any visited cell is higher than the starting summit, there is still a route. A cell exactly at water level counts as dry.

Raising the water can only break routes, so binary search finds the highest level that still works. On one final traversal, keep each cell’s predecessor. Follow those pointers back from higher ground until the path touches the limiting elevation. That cell gets the red ring. The pass can be several cells wide and more than one route can tie.

## One metre on a small screen

At 680 m the two sides of Flint’s pass touch. At 681 m the gap can be narrower than a screen pixel. Colouring the whole reachable area makes the change visible even on a phone. The fine contour lines interpolate between samples for drawing. The connectivity test always uses the original cells.

An early version clipped the coast against the rectangular map edge. It gave Crown an implausibly straight cliff and even clipped two spot heights. The tapered flanks leave all four summits intact. The tests check those heights and both sides of every pass.
