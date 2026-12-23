# Short Sheet · 24 December 2026

## Why this project?

It’s Christmas Eve, and a lot of people are about to find that the last piece of paper is 5 cm too short. Every December the same tip goes round: turn the box 45° and the paper will fit. I wanted to know when that’s true, and nothing in the repo so far was about folding.

I passed on three other ideas for 24 December. Earthrise (1968) would have been one more orbit project. The first Silent Night (1818) was tempting, but I couldn’t find a single thing to do with it that wasn’t just playing the tune. Fessenden’s 1906 Christmas broadcast is a good story with thin evidence behind it.

## How it works

Take a box a × b × h lying on its largest face. With no overlap:

```
straight    2(b + h) by a + h             area 2(a + h)(b + h)
at 45°      a square of side √2·((a+b)/2 + h)   area ((a + h) + (b + h))²/2
```

The average of two numbers is never smaller than their geometric mean, so the second area is never smaller than the first. They’re equal only when a = b. **Turning the box never saves paper.** It swaps a long sheet for a square one, which helps if a square is what you have. For a cube the formula gives a side of 2√2 edges, which is the known smallest square that wraps a cube (*American Mathematical Monthly*, problem 10716, 2001).

`fold.js` cuts the sheet along its creases and moves each piece rigidly. Two folds needed some thought:

- **A corner pleat.** When two walls rise together, the square of paper between them folds along its diagonal. Its position at every moment comes from one condition: the crease stays at 45° to both walls.
- **A pointed flap.** When the two long flaps close over the top by an angle φ, the flap between them has to swing by ψ, where cos ψ = (1 − sin φ) / cos φ. There are two solutions. One swings in and the other swings out, and people use the one that swings out, then fold it over last.

To decide what’s covered, each point on the box is traced back to every place on the sheet that could land there, and the outermost layer wins. The view has no perspective, so each flat piece reaches the screen by an affine map and a plain 2D canvas can paint the pattern on it. A small BSP tree sorts the pieces from back to front.

## Interesting notes

- My first version tore the paper. The short flaps folded over the top as flat rectangles while the pleats beside them went another way, and on the book the seam came apart by nearly 3 cm. I hadn’t drawn anything yet. A check that follows shared corners through the whole fold found it.
- The second version cheated. A train set wrapped nicely at 22° until I looked at the picture and saw white triangles on top, where a tucked corner had the back of the paper facing out. After I stopped counting that as covered, I couldn’t find a box and sheet that failed both straight and at 45° but worked somewhere in between. The train set got a different sheet.
- Four presents, three answers. The book works from 41° to 49°. The umbrella is nearly as long as its paper and only works from 44° to 46°. The train set needs a quarter turn, and the chocolates only wrap straight: at 45° more than a quarter of the box is bare.
- The rule usually quoted, the diagonal of the top plus one and a half times the height, gives 35.4 cm for the book. The true minimum is 34.7, so the rule has a little tape built in.
- The tests rebuild the finished parcel in Python from the folded pieces and compare the outer layer with the app’s answer at 10,800 points.
- Left out: overlap for tape, sliding the box off centre, joining two scraps, and winding a thin strip round the box in a spiral, which can use less paper than any of these.
