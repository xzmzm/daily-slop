# Two Wheels · December 9

## Why open the mouse?

The [Engelbart Institute’s account of December 9, 1968](https://dougengelbart.org/content/view/209/) lists enough inventions for a whole month of projects. The part I wanted to get my hands on was underneath the mouse. How do two little wheels, neither of which can steer, follow a diagonal roof?

There are two mice in this story. [The Computer History Museum](https://www.computerhistory.org/revolution/input-output/14/350) distinguishes Bill English’s early one-button wooden prototype from the three-button model Doug Engelbart used on stage. I drew the earlier one, pulled the case apart and added coloured marks so you can follow each wheel.

## Two independent readings

A drag produces a pair of signed distances. The hand takes both. Each connected wheel adds its component to the cursor and turns its painted mark in proportion to that distance. A disconnected wheel stays still. Reconnecting it only picks up future travel, so the cursor can stay offset from the hand. The white ring makes the missing motion visible.

The grid has 20 drawing units per square, with positive Y pointing down. A full revolution represents ten squares, a convenient display scale. Both points stop at the edges. The switches simulate lost motion and the drawing simplifies the mountings and wiring.

## Why replay matters

Trying to draw the same diagonal twice by hand makes a poor comparison. Replay walks a polyline at constant speed using cumulative segment lengths. It visits every corner between frames before interpolating the last little stretch. Otherwise a slow frame can shave the peak off the roof. With Y off, even the doorway gets folded into the baseline. Both counters still finish at zero on a closed house because they measure displacement.
