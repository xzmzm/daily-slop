# Swap Ring · 23 December 2026

## Why this project?

On 23 December 1954, Joseph Murray’s team at Peter Bent Brigham Hospital in Boston moved a kidney from Ronald Herrick to his identical twin Richard. Richard lived another eight years, and it’s remembered as the first organ transplant that lasted. It worked because the twins were genetically the same, so there was nothing to reject.

That raises the question of what you do without a twin. One answer has nothing to do with surgery: find other families with the same problem and swap donors. Felix Rapaport suggested it in 1986, and the first exchange was done in South Korea in 1991. Choosing who swaps with whom turns out to be a good small puzzle, and nothing in the repo so far was about matching.

I passed on three other ideas for today. The transistor demo at Bell Labs (1947) was too close to the chip projects. The Voyager landing (1986, forty years ago today) would have been another flight project. Oaxaca’s Night of the Radishes, a carving toy, is still tempting.

## How it works

Each pair is a node. There is an arrow from pair *i* to pair *j* when *i*’s donor can give to *j*’s patient, which needs two things:

- the kidney carries no A or B marker that the patient lacks, so O gives to anyone and AB only to AB
- the patient has no antibodies against that donor

A plan is a set of rings that don’t share a pair. The largest plan is easy to find if rings can be any length, and also if they can only have two pairs. With a limit of three it becomes NP-hard, but ten pairs is tiny, so `match.js` solves it exactly:

```
rings     = every ring of up to 3 pairs, stored once under its lowest-numbered pair
value[m]  = most patients served using only the pairs in bitmask m
          = max( value[m without its lowest pair],
                 size(r) + value[m without r]  for each ring r at that pair, r ⊆ m )
```

That is 1,024 subsets for ten pairs. The stranger adds an open chain. A second pass marks every (set of pairs, last pair) that a chain from the stranger can reach, then adds `value` of the pairs left over. The tests check both against a separate brute-force solver on 120 random boards.

New pools use rough US blood-type shares: 45% O, 40% A, 11% B, 4% AB. Three patients in ten are “sensitised” and clash with 60% of donors, the rest with 8%. A pair whose donor already fits is thrown away and redrawn, because those two wouldn’t need to join.

## Interesting notes

- That last rule explains who gets left behind. A type O donor fits almost anyone, so most pairs with an O donor never enter the pool. O patients can only take O kidneys, so they pile up: 58% of the patients drawn, and 70% of those still waiting after the best plan.
- I averaged the best plan over 5,000 random ten-pair pools. Rings of two serve 2.6 patients, rings of three 3.3, and rings of four only 3.5. One stranger with rings of three serves 5.7. So the fourth pair, with its eight operating rooms, buys very little. These numbers depend on my made-up antibody rates.
- The six-pair board came from a search. I drew random pools until one had a perfect answer (two rings of three) plus an easy two-way swap that ruins it. Mei and Omar are that swap: it takes one pair from each ring, and then nothing else fits.
- The ten-pair board was picked the same way: 4 with rings of two, 7 with rings of three, 9 with the stranger, and all three left over at 7 are type O.
- Rings are done all at once because a donor could back out after their partner has a kidney, leaving someone who has already given theirs with nothing. In a chain each patient receives before their own donor gives, so a broken promise costs less and the operations can be spread out.
- In the first layout the stranger sat in a corner and covered Ivan’s card, hiding the arrow that mattered most. Now the stranger takes a seat in the ring and everyone moves along.
- Left out: tissue type, age, distance, urgency, and donors who drop out halfway. Real programmes weigh all of these. Some hospitals can also transplant across blood types with extra treatment.
