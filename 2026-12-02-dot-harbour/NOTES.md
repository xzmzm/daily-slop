# Dot Harbour

## Why a harbour?

Georges Seurat was born on 2 December 1859. His view of Gravelines gave me a subject for today. The straight harbour wall reads clearly from across a room, yet up close the water breaks into little dabs of colour. I wanted both views on screen at once, so you could keep looking at the water while inspecting the paint. The boats, lighthouse and coastline here belong to an imaginary harbour. [Art Institute of Chicago on Seurat’s birthday](https://www.artic.edu/files/c4499808-0a7e-4d75-af0b-d0f8c92bbdff/AIC_MuseumStudies_14-2_UPDF.pdf#page=119) · [The National Gallery on the Gravelines painting](https://www.nationalgallery.org.uk/paintings/georges-seurat-the-channel-of-gravelines-grand-fort-philippe)

## Making the marks

The drawing starts as a hidden map. Each shape identifies a material such as sailcloth, whitewash or water. The sun path consists of short broken streaks. Their spread increases toward the bottom of the picture, where the water is closer.

Two staggered, jittered grids cover that map. The coarser grid lays down 18,300 broad dabs, then 59,400 finer dabs break up their edges. The material beneath each centre supplies a weighted choice of pigments. Water gets flatter, more horizontal marks. A seeded generator fixes the position, shape, pigment slot and stacking order of each dab. Switching light replaces the seventeen colours assigned to those slots.

## Inside the circle

The first loupe enlarged a crop of the finished PNG. At eight times magnification, the raster’s soft edges were more conspicuous than the paint. The loupe now redraws the original ellipses at its own resolution. It looks up nearby marks in a grid of 32-unit bins, includes dabs that cross the rim and restores their paint order.

The two readouts answer different questions. Each dab whose centre falls in the circle gets one vote in the pigment list. For the swatch, a large dab showing through a gap really does cover more area. The app reads the actual print pixels inside the circle, converts each sRGB channel to linear light, averages those values and converts back. A dark mast can shift the swatch even when its pigment misses the top three.

At the edge of the picture, the whole sampling circle slides inward. That keeps the ring, the lens and the swatch on the same patch, including when a phone rotates or the magnification changes.
