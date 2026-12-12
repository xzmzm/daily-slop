# Shape Bias · 16 December 2026

## A birthday question

[Vasily Kandinsky was born on 16 December 1866](https://www.guggenheim-bilbao.eus/en/the-collection/artists/kandinsky-vasily). His 160th birthday seemed a good excuse to try an assignment from his classroom. In a [surviving Bauhaus questionnaire](https://artsandculture.google.com/asset/staatliches-bauhaus-weimar-basic-colour-and-shape-questionnaires-for-students-of-the-weimar-bauhaus-vassily-kandinsky/vQHNSWvtS_HqsA), the respondent gets three shapes and three colours, each to be used once.

I liked how little room there is to manoeuvre. There are only six answers. A whole colour picker would have buried the interesting question of which shape should give up its blue when you decide you want a blue triangle.

## Two swatches move with one click

The palette is a three-element list in triangle, square, circle order. Each element points to an ink. To change a shape, find the index that holds its new ink and swap the two entries. You can reach every valid arrangement, and none of the three shapes can lose its colour.

The comparison uses a separate fixed list. Counting identical positions produces zero, one or three matches. Two is impossible. If two pairings agree, there is only one colour left for the last shape. The comparison temporarily locks the swatches, so a stray click cannot overwrite your answer.

## From form to print

The three poster designs are original compositions. Each has a few large shapes and small echoes, such as the line of discs along the foot of the second print. All copies of a shape draw from the same palette index. Changing one ink can shift the apparent weight of a whole page.

The preview and download both call the same SVG function. Coordinates, colours and type go into the file, with system font fallbacks for the lettering. I kept the exported file editable. A missing font can change the lettering slightly on another machine.

Kandinsky favoured a yellow triangle, a red square and a blue circle. A [later investigation of the associations](https://pmc.ncbi.nlm.nih.gov/articles/PMC3769683/) gives some history and reasons to be cautious about treating them as universal. The comparison counts agreements with one person.
