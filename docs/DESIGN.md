# The look

**The price is liquid in a glass shoe.** The shoe is full to the collar at $120, the list price in 2024. Each layer is one of those who get paid, from the first at the bottom to the last at the top, and its volume is its share. When the tariff goes up, the red layer swells, and what the pair costs on top of $120 runs over the brim onto the table.

Everything below the shoe stays in that world: the same liquids in a tube, in a tall straight glass and in five that fill up. There are no cards, no icons and no other kind of chart.

## What must stay true
- **A layer's volume is its amount.** Not its height: the shoe is wider at some heights than at others. A count of random points in the shoe has to give each amount back within a few cents.
- **In a straight glass, height is money**, and in the tube, length is.
- **What lies on the table is what the pair costs on top of $120.** Below $120 the shoe isn't full.
- **Every amount also stands in words**, on a line that starts at its layer. Color alone never says anything.
- The amounts change at once. The liquid takes a moment to follow.
- The picture shows only what the model says. If the two disagree, the picture is wrong.

## Type
One family, Funnel Display, self-hosted. The headline is heavy (700), tight and very large, and it stands behind the glass, which bends it. Text is 450, names of amounts are 600, digits all have the same width. No capitals for labels, no small labels above headings.

## Color
| | | |
|---|---|---|
| Table | `#eff0f0` | the whole page, top to bottom |
| Ink | `#10171b` | text |
| Soft ink | `#3b474e` | second lines |
| Red | `#d3121d`, in text `#bd0f1a` | the tariff, and what shoppers pay of it |
| Focus | `#1466d8` | the ring of the keyboard |

Layers, bottom to top, with how they look as lines: materials `#2a7d42`, workers `#d89a00`, factory `#6b30a4`, shipping `#8d999f`, tariff `#d3121d`, brand `#0a5596`, store `#3f9f80`, average discount `#8fa1a9`. `src/glass/dyes.ts` holds what each liquid does to light, for the shoe and for the straight glasses.

## Layout
- **First screen:** the headline and the shoe share the left two thirds. The list stands at the right, in the order of the layers, with the choices inside the rows that they change. The top of the next headline looks in at the bottom.
- **Who pays for the rise:** a tube lies on the table, its colors shine through, and two knobs under it move the borders. The studies are buttons that set the knobs.
- **The same money in a straight glass:** the glass stands in the middle, the layers are taken apart on both sides of it, and the row of choices stays in view.
- **How it works:** five glasses, each fuller than the last.
- **On a phone:** headline, shoe, list, sentence. A slider under the tariff takes the place of the knob, and lines run in lanes at the side.
- Lines of text stay under 70 characters.

## Movement
Things move when the visitor moves them: turning the shoe swings the liquid, pulling the red knob swells the red layer. Nothing slides in by itself. With reduced motion the liquid stays level.

## Words
Short and plain. The page speaks about the pair, the factory and the shopper, never about itself, and nobody says "I": the work was done by an AI model, and the last lines say so.

## Without the picture
A browser that can't draw the shoe gets a photo of how it starts, with the same list, choices and sentences. Without JavaScript the page still says who gets what at today's tariff.
