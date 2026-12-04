# Rain Split build notes

## Why this project?

December 5 is World Soil Day, and the 2026 FAO theme is soil compaction. A pair of trays makes the comparison tangible. Both get the same storm, and only the soil's ability to take up water changes. Drizzle, a shower and a downpour show how the same pair of soils behaves at different rain rates. [FAO’s 2026 theme](https://www.fao.org/world-soil-day/key-messages-2026/en)

## How it works

Each soil has an infiltration capacity in mm/h that declines as the storm goes on. The capacity is the floor plus the difference between the initial and floor capacities multiplied by `exp(-t / 9)`, where `t` is in minutes. Loose soil goes from 35 toward 13 mm/h and compacted soil from 14 toward 4 mm/h. The 9-minute time constant and the rates are chosen for the demo.

At each moment the soil takes up the lower of the rain rate and its current capacity. Solve for when capacity first drops below the rain rate, then integrate the constant rain rate before that point and the falling capacity after it. The leftover rain becomes runoff immediately. Displayed runoff is the rounded total minus rounded infiltration so the two readouts add back up.

## Interesting notes

The 8 mm/h drizzle stays below the loose soil's minimum capacity but crosses the compacted soil's capacity after about eight minutes. At 60 mm/h both trays start shedding water immediately. This gives the timeline a useful contrast at both ends of the intensity control.

The drawing shows cumulative infiltration as a deeper blue-green zone and cumulative runoff as a wider orange strip. The scaled sketch leaves out ponding, drainage and redistribution below the surface. Its drawn wetting depth has no physical unit.
