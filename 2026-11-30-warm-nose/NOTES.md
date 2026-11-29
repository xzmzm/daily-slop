# Build notes

## Why this project?

The Thanksgiving storm brought wet snow to parts of the Tennessee Valley and freezing rain to northern New England. A temperature taken at ground level leaves out the part I wanted to see: the same snowflake could pass through several different temperatures before it lands. The November builds already had a sky tracker and a flight simulator. This one gives you control of the air itself. [Associated Press storm report](https://apnews.com/article/bbf9dad3076a69b9bd18b7c0c80490ad) · [National Weather Service precipitation guide](https://www.weather.gov/iwx/sleetvsfreezingrain)

## How it works

Start a frozen particle at 3,000 m. The upper kilometre stays at −8 °C. The middle layer starts at 2,000 m and reaches down to the top of the −3 °C surface layer. The depth control moves that shared boundary, so a deeper surface layer also shortens the middle layer. At 0 m the middle layer reaches the ground.

From the start of the middle layer, multiply the metres travelled in above-freezing air by its temperature above 0 °C. Divide by 3,600 °C·m and cap at 1 to get the melt fraction. In the surface layer, accumulate 3 °C·m per metre fallen. The particle becomes sleet when that cold exposure reaches the greater of 500 °C·m and 4,200 °C·m times the melt fraction. The lower threshold for partly melted flakes represents ice remaining in the particle.

A particle that never melted lands as snow. One that only partly melted and never refroze lands as wet snow. A fully liquid drop that reaches the ground becomes rain when the warm layer extends to the surface and freezing rain when it lands on the cold surface. The dotted path and moving particle query the same phase function at different altitudes.

## Interesting notes

- At +3 °C and 250 m of cold air, the flake accumulates 5,250 °C·m of warmth and 750 °C·m of cold exposure. It melts completely and reaches the ground liquid.
- At +3 °C and 1,150 m of cold air, the flake accumulates 2,550 °C·m of warmth. It retains some ice and refreezes before landing. Moving the shared boundary changes both the melt and refreeze distances.
- The cutoffs are illustrative. Real particles differ in size and fall speed, and humidity and gradual temperature transitions also affect their phase.
