# The look

**The price is liquid in a glass shoe.** The shoe is full to the collar at $120, the list price in 2024. Each layer is one of those who get paid, from the first at the bottom to the last at the top, and its volume is its share. When the tariff goes up, the red layer swells, and what the pair costs on top of $120 runs over the brim onto the table.

Everything below the shoe stays in that world: the same liquids in a tall straight glass, in a tube and in five glasses that fill up. The results of the tests are shown with test tubes and with drops. There are no cards and no icons.

## What must stay true
- **A layer's volume is its amount.** Not its height: the shoe is wider at some heights than at others. `src/glass/shape.test.ts` counts random points in the shoe, and has to get each amount back within a few cents.
- **In a straight glass, height is money**, and in the tube, length is.
- **What lies on the table is what the pair costs on top of $120.** It is part of the list price and not a ninth cost, so it stands under the list, on a line that starts at the puddle. Below $120 the shoe isn't full.
- **One price is the price.** The list price is the biggest amount beside the shoe, because it is what fills the shoe. What you pay and the average discount add up to it.
- **$120 is the price of one pair:** knit, for sports, from Vietnam, in 2024. For any other pair the page says whose price it is.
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
| Red | `#d3121d`, in text `#bd0f1a` | the tariff, and nothing else |
| Dark liquid | `#1f292f` as a line | what shoppers pay of the rise, in the tube |
| Focus | `#1466d8` | the ring of the keyboard |

Layers, bottom to top, with how they look as lines: materials `#2a7d42`, workers `#d89a00`, factory `#6b30a4`, shipping `#8d999f`, tariff `#d3121d`, brand `#0a5596`, store `#3f9f80`, average discount `#8fa1a9`. `src/glass/dyes.ts` holds what each liquid does to light, for the shoe and for the straight glasses.

## Layout
The order is that of the questions: the shoe, where every dollar goes, who pays for the rise, how the model works, how it was tested, what it can't tell you, sources.

- **First screen:** the headline and the shoe share the left two thirds. At the right, two short paragraphs answer the headline: who gets the biggest part, and what the tariff does to the tag. Under them the list stands in the order of the layers, with the choices inside the rows that they change. The last line of the screen says whose project this is, that the amounts are estimates, and that the tariff is probably a little too high. The top of the next headline looks in at the bottom.
- **The red knob** runs on a rail at the left edge, and a line ties it to the red layer. The rail goes from the base rate to 200 points more, and the menu's tariffs are marked on it. Its scale is a square root, because a change from 0 to 20 points matters more here than one from 180 to 200. The line under it is a sum that gives the amount in the list: the rate, what the factory is paid, and the port fees.
- **Low windows:** the size of the text follows the window's height too. Where that isn't enough, the two paragraphs get smaller, step by step, until they clear the list.
- **Where every dollar goes:** a straight glass, and beside it the same layers as a list. Each opens to what is in it, one at a time, so that glass and list fit into the window together. The list price is marked on the glass.
- **Who pays for the rise:** a tube lies on the table, its colors shine through, and two knobs under it move the borders. The studies are buttons that set the knobs, and each says what this pair would cost then. While they scroll, the tube stays at the top of the window. No sentence stands above the tube, so another tariff never pushes it away.
- **How the model works:** five glasses, each fuller than the last.
- **How the model was tested:** first the one thing that changes how to read the page, large. Then a chart for each test: ten test tubes, one a year, against the line that was needed; thirty drops, one a shoe, over the band that was needed; ten companies on a scale where half as much and twice as much are equally far from right. The thirty shoes are also a list that opens. The charts are drawn when the site is built, from the files that the tests wrote.
- **Up to 880 px, or taller than wide:** headline, shoe, list, sentences. A slider under the tariff takes the place of the knob, and the new list price stands right under it. Lines run in lanes at the side. All of the shoe is in the window. From 680 px on, the list and the sentences stand side by side.
- **For a thumb:** whatever can be tapped is at least 32 px high, and most of it 44. Knobs and the slider only follow a thumb that moves sideways, so scrolling over them changes nothing.
- Lines of text stay under 70 characters.

## Movement
Things move when the visitor moves them: turning the shoe swings the liquid, pulling the red knob swells the red layer. When it is let go, the shoe swings back to where it stood, so its lines never end up crossed. A choice never moves the other choices or the paragraph below it. Nothing slides in by itself. With reduced motion the liquid stays level. Each hint goes once it has been followed. As soon as something was changed, the page says what, and offers the way back. If the changes came with a link, it says that too.

## Words
Short and plain. The page speaks about the pair, the factory and the shopper, and nobody says "I": the work was done by an AI model, and the first screen and the last lines say so. What rests on an assumption starts with "if". What the workers' layer holds is what they cost, and never what they get, because the factory also pays their social insurance.

## Without the picture
A browser that can't draw the shoe gets a picture of how it starts, with the same list, choices and sentences, and the page says why. Without JavaScript the page still says who gets what at the tariff of December 2026.

## On slow computers

- **The page never waits for the shoe.** The words and the list are there first, and a line says that the shoe is on its way. If nothing at all of its file comes for 15 seconds, a picture takes its place. The headline stays black under the picture until the glass that bends it is there. It waits 2.5 seconds for its letters, and no longer.
- **How fast is this computer?** Two small pictures show that before the big ones come.
- **While the shoe moves,** the picture gets coarser until it keeps up. **At rest,** 72 fine pictures are laid over each other. Each comes in bands, one per frame, so that the page still scrolls and answers in between. A slow chip stops after 24.
- **No graphics chip, or one that is far too slow:** a still picture takes the shoe's place, and everything else works.
