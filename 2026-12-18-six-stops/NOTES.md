# Six Stops · 18 December 2026

## Why this project?

18 December is the UN's Arabic Language Day. It marks the day in 1973 when the General Assembly made Arabic one of its official and working languages. The other date candidates were the SCORE satellite (1958) and the discovery of Epimetheus, the moon that trades orbits with Janus (1966). The last three days have already been about orbits and flight. So I went with writing.

The part of Arabic script that surprises newcomers most is not the right-to-left direction. It is that a word is cursive but often not one connected stroke. A word like وردة (rose) is four letters in four separate pieces, while سلام is mostly one stroke. The rule behind it is small enough to fit in one toy.

## How it works

Every letter has a joining type, taken from Unicode's `ArabicShaping.txt`:

- **D (dual):** joins to the letter before and the letter after. That's 22 of the 28 letters.
- **R (right):** joins only to the letter before it: ا د ذ ر ز و, plus ة.
- **U (none):** hamza ء.

For the letter at position i, it connects backward if the previous letter is D and this letter is D or R. It connects forward if it is D and the next letter is D or R. The four position forms fall out of those two booleans: both → medial, back only → final, forward only → initial, neither → isolated. A new **piece** starts at every letter that does not connect backward. The counters show letters, joins (the number of backward connections) and pieces. Pieces always equal letters minus joins.

The browser does the actual shaping. The app only decides where to split the word into `<span>`s. Splitting exactly at piece boundaries is safe, because nothing joins across those points anyway. The coloured spans therefore look the same as the unsplit word would.

The letter cards force each form on an isolated glyph using the zero-width joiner (U+200D): `letter + ZWJ` gives the initial form, `ZWJ + letter + ZWJ` the medial, and `ZWJ + letter` the final.

## Interesting notes

- **DecoType Naskh ignores ZWJ in Chromium.** The big word looks lovely in it, but every card rendered in its isolated form whatever I asked for. The cards now prefer Geeza Pro, which honours the joiner. The word itself stays in Naskh.
- **Lām-alif is a ligature.** In سلام the browser draws لا as one combined shape. The cards still show lām medial and alif final, which is the underlying logic, but the word on screen fuses them. I left that as it is: it's how the word really looks.
- The piece colours are inherited through a CSS custom property so the numbered badge under each piece can use the same colour. My first attempt used `currentColor` for the badge background after I'd already set the badge text to paper colour, and got invisible badges.
- Out of scope: vowel marks (ḥarakāt), Persian/Urdu letters (پ چ ژ گ — گ is dual, ژ is right-joining), and the keyboard's lack of hamza carriers like أ and ؤ. The rule extends to all of them unchanged. Only the table would grow.
