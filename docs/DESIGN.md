# The look

**The price is a stack of shipping containers.** On a real container the big painted letters say who owns the box. Here they say who gets the money. Every box is exactly as tall as its dollars, so the words themselves are the chart: STORE towers over MATERIALS.

This replaced two earlier looks (a sneaker shop page, and an upright dollar ruler). Both were clear, and both could have been anyone's.

## Rules

1. **Height is money, and nothing else is.** One scale for the whole stack, with dollar marks beside it like the draft marks on a ship. No box is made taller to fit its letters.
2. **The letters are drawn in code and stretch** (`src/page/letters.ts`). Block letters with cut corners, as on containers and team shirts. Stems keep their thickness, and only the length grows with the money. A box too thin for letters (shipping, 73 cents) has its name beside it, among the marks.
3. **The shoe stands on its price.** When the price grows, the shoe goes up. The shoe is a real 3D object, the boxes are HTML, and both take their places from `src/page/layout.ts`, seen through the same lens (`src/shoe/lens.ts`).
4. **The stack and the shoe are the only loud things.** Everything else is one quiet typeface on flat color.
5. **Red is the tariff.** It is used for nothing else.
6. **The tariff box can be dragged.** Pull the tab on its top edge and everything above it moves. The buttons and the arrow keys do the same.
7. **One moment on arrival:** the boxes land, from the bottom up, then the shoe. After that, things only move when the visitor changes something. With reduced motion nothing drops.
8. **Taking the shoe apart** lets the stack sink, as if you went up in a crane, and the parts float above it with their prices.

## Paint

| Name | Color | Where |
|---|---|---|
| Dawn | `#f6bcc8` | the sky behind everything |
| Blush | `#fbdce2` | buttons that aren't picked, and the top of the stack |
| Ink | `#17203f` | text, picked buttons, letters on light boxes |
| Shoe green | `#2f5f58` | materials, the same green as the shoe |
| Marigold | `#f7b51b` | workers |
| Slate | `#55637a` | factory |
| White | `#ffffff` | shipping, letters on dark boxes |
| Signal red | `#d8231a` | tariff only |
| Cobalt | `#1e4fa8` | brand |
| Sky blue | `#93cbea` | store |
| Rose | `#f3a9b8` | the average discount, with faint letters, because nobody gets it |

The steel (ribs, rails, corner castings) is a pattern in CSS. Its ribs also run faintly over the letters, so that they look painted on.

## Type

- **On the boxes and in the name:** the letters drawn for this site.
- **Everything else:** Barlow Semi Condensed (SIL Open Font License), made after road signs and license plates in California. Sentence case.
- Buttons have the same cut corners as the letters.

## Layout

    laptop   | button        the shoe        | Landed                       |
             | price                         | Who gets your $120?          |
             | marks | DISCOUNT       12.00  | one sentence                 |
             |       | STORE          47.50  | Tariff, and who pays         |
             |       | BRAND          25.04  | Made in                      |
             |       | TARIFF          9.19  | Upper, Made for              |
             |       | FACTORY  WORKERS ...  | three sliders                |

    phone    question, the shoe on the stack, then the controls

The stack stays in view while the controls scroll. Under 900 px wide, everything stands in one column. A picture narrower than 520 px has smaller amounts and fewer names.
