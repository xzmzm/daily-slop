# Curb Cut

## Why this project?

December 3 is the [International Day of Persons with Disabilities](https://www.un.org/en/observances/day-of-persons-with-disabilities). Street crossings offered a concrete subject for a small app. The station and library sit on the same street, and the important question is whether that street connects all the way through.

## How it works

Westbank is a twelve-junction grid. Each pair of adjacent junctions has a two-way edge weighted by its length in metres. The router skips edges with an active barrier, then uses Dijkstra's algorithm to find the shortest remaining route. It records the predecessor of each improved junction so the same result can supply the distance, street name, and path drawn on the map.

Market Street is 680 m end to end. The starting route uses the southern street, adding 188 m in each direction. Lowering the first curb opens a northern detour via Wren Street, which is 48 m shorter. Adding the ramp as well makes the entire 680 m direct route available.

## Interesting notes

The closed gate on the northwest block makes the two detours behave differently. Without it, the router would take the shorter northern detour from the start and lowering the curb alone would have no visible effect. The map explores connectivity with binary barriers and assumes that every open edge is usable.
