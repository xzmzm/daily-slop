# Double Take — December 4, 2026

December 4 is listed as National Dice Day. That suggested a probability toy where the first thing you try can overturn the odds. Efron’s four dice make a loop with one roll per side, but let each side roll twice and A versus B goes the other way. [December 4 calendar](https://nationaldaycalendar.com/december/4) · [Efron dice example](https://www.mit.edu/~asah/papers/2302.11293.pdf#page=2)

## How it works

Each die is six equally likely face positions. Two positions can carry the same value. The app keeps repeated values so their multiplicity comes through automatically. With one die per side, it compares six values against six values, yielding 36 ordered outcomes. With two dice per side, it builds a list of 36 ordered sums for each side and compares all 1,296 pairs. Every pair contributes one count to the chart at the left total minus the right total. The roll buttons draw from the same face arrays independently and keep a separate sample for the current matchup.

## Why A versus B flips

A has four 4s and two 0s, while every face of B is a 3. With one roll each, A wins whenever it rolls a 4, or 24 times in 36. With two rolls each, B always totals 6. A needs both throws to land on a 4 because 4 + 0 falls short. That happens 4/9 of the time, so B wins 5/9. The useful view is the signed margin. Two draws of A can land at −6, −2, or +2 against B, and their respective frequencies are in the ratio 1:4:4.
