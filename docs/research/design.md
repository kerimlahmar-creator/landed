# What exists already, what Landed should look like, and which shoe it can use

Written December 23, 2026. Every address below was opened that day, unless the line says otherwise.
"Mine" marks my own test, sum or reading. No lawyer has read this.

## What a builder needs

1. **Two pieces come close. Do not write "the first".** [The Price Behind the Price](https://thepricebehind.com/) splits a $120 sneaker live, but says its data is made up. [UrbanStyle](https://urbanstylefootwear.com/how-much-does-it-cost-to-make-a-shoe/) splits a $100 sneaker with sources, in a long article (rule writers: do not open it yet, see section 1). I found nothing that joins sources, tariff law, who pays, ranges and a 3D shoe.
2. **Put the money on a plain bar with a $0 to $120 ruler.** The shoe is the way in. Its pieces only stand for materials. Labor, factory, freight, duty, brand and store have no piece.
3. **One slider and one button take the shoe apart.** Do not tie it to page scroll.
4. **Part names:** beside each piece on a laptop. On a phone, names only, left and right in turn, 12 px or larger.
5. **Controls:** price, country, kind of shoe, tariff, share passed on. Mark where each slider started. Keep the whole scenario in the address.
6. **Shoe: build our own in code from measured millimetres.** My test shoe has 8 pieces and 32,096 triangles. No rubber toe cap, no toe bumper, no stripes on the sole or sides.
7. **Backup: the Khronos sample shoe,** CC BY 4.0, credit Shopify, with its marks removed. Switch if ours still looks like a toy after three rounds.
8. **The drawn sole must match the tariff line.** US Customs cares how far the sole climbs up the upper (1/4 inch) and how far around it goes (40% and 60%).
9. **Stack:** React 19.3.1, Vite 8.4.5, three 0.188.0, no drei. My test page with the shoe in it is 205,784 bytes of script after gzip.
10. **Numbers live in normal HTML, never inside the 3D picture.** Check for WebGL 2, add an error boundary, and show a drawn side view when 3D fails. Draw only when something changes.

---

## 1. What exists already

### Answer

I ran about 18 web searches and opened each piece below. GitHub lists 0 projects for ["sneaker tariff"](https://api.github.com/search/repositories?q=sneaker+tariff) and ["shoe tariff"](https://api.github.com/search/repositories?q=shoe+tariff). Nothing I found joins all five: sourced numbers, country and tariff law, who pays, a range on each answer, and a 3D shoe. That means "not found". It does not mean "does not exist". My tools refuse the New York Times, Wall Street Journal, Reuters, Financial Times, Guardian and AP, so I could not check their graphics.

### The two closest

**[The Price Behind the Price](https://thepricebehind.com/)**, a student finance project. Files last changed November 1, 2026 (web server date).

- What it is: 13 products. One is "Sneakers", $120.00, Vietnam / Indonesia, in 12 parts that add up to $120. Ten sliders run from -50% to +100%. It has a stacked bar, a ring chart and a table.
- Does well: the total changes live, and every part has a name and a dollar amount.
- Lacks: the footer says all data is fictional. No sources, no ranges, no 3D. You cannot change the country. The address never changes, so you cannot send a scenario to someone.
- My test: I doubled the import duties. The price went from $120.00 to $128.00. The shopper pays all of it. The page never asks who pays.
- For us: same price, same question. Credit it, and look different.

**[UrbanStyle Footwear, "How Much Does It Cost to Make a Shoe?"](https://urbanstylefootwear.com/how-much-does-it-cost-to-make-a-shoe/)**, Abdul Vahith, updated October 26, 2026.

- What it is: a long article with a $100 sneaker split into steps ($20.00 to the factory, $0.69 freight and insurance, $50.00 to the store).
- Does well: each figure has a source and a grade from B to E. Six ready scenarios sit behind buttons, such as sold direct, made in Indonesia, or a $165 running shoe. The data file (81 rows) is free to use with credit. It also traced the famous $100 Nike split to a 2014 interview. (The cost note found a photo of the sheet itself: a handout from a 2014 workshop.)
- Lacks: no shoe picture that comes apart. You cannot type a price, country or tariff. The scenarios show single numbers, not ranges. I searched its text and found nothing on who absorbs a tariff (mine). The address stays the same when you pick a scenario (my test).
- Who gains: the author runs a footwear site.
- **Warning:** it prints numbers close to the two blind tests. Whoever writes the rules should not open it before the rules are frozen.

### Shoes

| Piece and date | Does well | Lacks |
|---|---|---|
| [Solereview, "What does it cost to make a running shoe?"](https://www.solereview.com/what-does-it-cost-to-make-a-running-shoe/), charts from May 2016 | One picture says it all: a $100 shoe cut into bands. $21 to make, $5 freight, insurance and duty, $8 marketing, $13 other costs, $1 tax, $2 net profit, $50 store. Also factory prices for 22 real models, from January to May 2016 shipping records | Static. Tariffs of 2016. A footnote says freight, insurance and duty are assumed. The shoe outline makes the areas uneven (mine) |
| [WearTesters, Nike cost breakdown](https://weartesters.com/cost-breakdown-100-nike-sneaker/), December 16, 2014 | The split many sites repeat: $28.50 costs, $21.50 to Nike, half to the store. Numbers credited to Matthew Kish, Portland Business Journal | Static pie chart, one shoe, 12 years old |
| [@dieworkwear thread](https://threadreaderapp.com/thread/1909741170953273353.html), April 8, 2025 | Clear for ordinary readers | Repeats the two above. All three are one family of numbers, not three sources |
| [CNBC with AlixPartners](https://www.nbcsandiego.com/news/business/money-report/heres-how-tariffs-could-affect-the-price-of-goods-like-shoes-and-sweaters/3840967/), June 5, 2025 | Each step from factory to shelf, before and after a tariff. Men's shoe from Vietnam: $29.50 to make, about $95 in the store | Two fixed cases. It assumes the 60% margin is kept, so the shopper pays more than the tariff itself |
| [ProPublica and The Oregonian](https://www.propublica.org/article/nike-trump-tariffs-impact-workers-prices), May 7, 2025 | Good questions and answers on Nike and tariffs | Text only. Its price example comes from a shoe trade group |
| [Nike price drawn inside a shoe](https://thesocietypages.org/graphicsociology/2009/05/28/the-price-of-a-pair-of-nikes-in-1995/), post of May 28, 2009, drawing from Dalton Conley, *You May Ask Yourself*, 2008, p. 399 | Shows profit taken at three points: supplier, Nike, store | **The best case against our idea.** The reviewer says the shoe shape confuses: $2.75 of labor looks almost as big as $9.00 of materials. The advice is plain rows |
| [Streetland](https://streetland.vercel.app/sg/blog/cost-of-a-sneaker), May 7, 2026 | A range in euros for each piece of a EUR 200 sneaker: upper 6 to 10, midsole 3 to 5, outsole 2 to 4 | A seller. No linked sources. Text only |
| Oliver Cabell | [A review site](https://www.apetogentleman.com/oliver-cabell-sneakers/) (no date) says the brand prints the cost of each shoe | The [product page I opened](https://olivercabell.com/products/low-1-ds-black-mens) shows none today |
| [Emersya for Salomon](https://www.emersya.com/case-study-salomon-3d-shoe-customization/), [Vectary cycling shoe](https://app.vectary.com/examples/cycling-shoe-configurator/) | Shoes in 3D whose parts come apart | No money at all |

### Clothes and phones

| Piece and date | Does well | Lacks |
|---|---|---|
| [NPR Planet Money Makes a T-Shirt](https://apps.npr.org/tshirt/#/boxes), December 2013 | One upright bar with a dollar ruler. Men's shirt: $12.42 in 12 steps, tariff $0.33. Works at 375 px | The chart is a background picture with no text behind it. Nothing changes. The [code](https://github.com/nprapps/tshirt) is all rights reserved |
| [Public Eye, Zara hoody](https://www.publiceye.ch/en/topics/fashion/what-makes-up-the-price-of-a-zara-hoody), November 14, 2019 | Explains how each number was estimated. Factory EUR 1.53, fabric EUR 5.35 | Static. From a campaign group |
| [Statista with Clean Clothes Campaign](https://www.statista.com/chart/34514/breakdown-of-the-retail-price-of-a-t-shirt/), May 22, 2025 | EUR 29 T-shirt: almost 60% to the store, under 1% to workers | Static. A campaign group's estimate |
| [Fairphone 2](https://www.fairphone.com/stories/cost-breakdown-of-the-fairphone-2), September 9, 2015 | A company opens its own books: EUR 525 phone, EUR 9 net result | The company's own forecast, and old |

### Public money splits

- [USDA Food Dollar](https://www.ers.usda.gov/data-products/food-dollar), updated November 17, 2026. **The closest official relative.** Its [app](https://fooddollar.ers.usda.gov/?navbar_id=bills&tab_id=bill&bill=igb&xf=Xf1000&year=2025) cuts a dollar bill by length. It has a year slider from 2007 to 2025, tabs for picture, chart and table, and the state in the address. In 2025 stores got 14.3 cents and processing 17.2. Weak spot: at 375 px the picture shrinks from 941 to 230 px wide and the names cannot be read (my test).
- [EIA, what we pay for in a gallon](https://www.eia.gov/petroleum/gasdiesel/), September 2026 data. Two pumps stand side by side. Each is a frame around a plain stacked bar. Gasoline is $4.36: taxes 12%, distribution and marketing 11%, refining 25%, crude oil 52%. Nothing can be changed.

### Tariff calculators

| Tool and date | For | Does well | Lacks |
|---|---|---|---|
| [DexoCalc](https://www.dexocalc.com/shopping-calculators/tariff-calculator-2026-how-much-more-will-you-pay/), October 25, 2026 | Shoppers | Best rule of the group: price x import share x tariff x share passed on | No shoe, no split |
| [TrueValueCalc](https://truevaluecalc.com/tariff-cost-calculator/), June 2026 | Shoppers | You set the share passed to the buyer | No shoe, no split |
| [Omni Calculator](https://www.omnicalculator.com/finance/trump-tariff), says September 8, 2026 | Shoppers | 22 countries, share passed on can change | My test (clothing, China, $120) still used March 2025 rates, on the shelf price |
| [TariffCheck](https://tariff-calc.pages.dev/category/clothing/), March 25, 2026 | Shoppers | Fast: $130 running shoes become $156 | Takes a flat 20% of the shelf price (mine). No author named |
| [BackofNapkin](https://backofnapkin.netlify.app/personal-finance-calculators/trump-tariffs/), April 2, 2025 | Shoppers | Yearly cost for a household | Out of date. Assumes 90% is passed on |
| [NerdWallet](https://www.nerdwallet.com/business/loans/calculators/tariff-calculator), April 21, 2026 | Shop owners | The price a shop needs to keep its margin. Closest to "who pays" | Not for a shopper |
| [Flexport simulator](https://tariffs.flexport.com/), log to December 8, 2026 | Importers | A dated log of every tariff change. Inputs in the address. Asks for the customs value, not the shelf price | Sign-up after five searches. A robot check stopped me, so I did not see a result |
| [Drip Capital](https://www.dripcapital.com/en-us/tariff/footwear/), [TariffCalc](https://tariff-calculator-app.vercel.app) (March 2026) | Importers | Footwear lines are listed | No shelf price. Drip Capital is a lender looking for customers |
| [MicroSim tariff simulator](https://dmccreary.github.io/economics-course/sims/tariff-simulator/), Dan McCreary, 2026, CC BY-NC-SA 4.0 | Students | Supply and demand graph, tariff slider 0 to 100%, "Who Pays?" switch | No shoe, no price split |

**Mistake to avoid:** some shopper tools put the tariff on the shelf price. Flexport asks for the customs value. CNBC puts the duty on the $29.50 cost, not on the $95 price.

### Whom to credit

NPR Planet Money (Jeremy Bowers, Danny DeBelius, Alyson Hurt, Wes Lindamood). Solereview. Matthew Kish and the Portland Business Journal. USDA ERS. EIA. CNBC and AlixPartners. Dalton Conley's drawing and its Graphic Sociology reviewer. UrbanStyle Footwear. The Price Behind the Price, by title and link (its author gives a name on the page). For ideas: Bartosz Ciechanowski, the Exploded Lens project, En-ROADS.

---

## 2. What it should look like

### One rule first (mine)

The shoe invites. The bar tells the truth. The 2009 reviewer above is right that a shoe shape hides amounts. So never let the size of a shoe piece stand for dollars. Let the pieces fly out and connect to the "materials" slice of a plain bar. The other steps stay on the bar.

### Live references

I looked at these on a laptop size (1,280 px wide) and a phone size (375 px wide).

**1. [Mechanical Watch](https://ciechanow.ski/mechanical-watch/)**, Bartosz Ciechanowski, May 4, 2022.
- Copy: one slider moves every part along one tilted line, out and back. The object shrinks as it opens, so it never leaves the frame. The body is grey. Only the parts being discussed have color.
- Numbers: 4 px track, 40 px round knob inside a 50 px touch area. Text 19.2 px on 30.72 px lines, in a 704 px column.
- Phone: picture 337 x 337 px, slider 300 px. No names on the picture. Colored words in the text match the parts.
- Not: some colored words are too pale (2.1:1, 2.68:1 and 3.28:1, mine). The [standard asks for 4.5:1](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). Its sliders are not real form controls, so a keyboard cannot move them.

**2. [Exploded Lens](https://wonjyou.github.io/exploded-lens/)**, a hobby project, [code](https://github.com/wonjyou/exploded-lens) last changed December 9, 2026. **The best match.**
- Copy: nine parts made fully in code, with no model file. Each part starts a little after the last one. A name fades in only when its part is 70 to 100% out. Names stay at least 10 px inside the edges. Movement closes 95% of the gap in about 0.5 s (mine, from its formula).
- Phone: the stack turns nearly upright in the top half. Names only, left and right in turn. No overlap at 375 px.
- Not: the names are 10 px on a phone. Black stage, italic serif headline, small capitals in a typewriter font, numbered chapters. Page scroll drives it, and there is no slider. It has no licence, so copy ideas and not code.

**3. [Apple iPhone 18 Pro, "Take a closer look"](https://www.apple.com/iphone-18-pro/)**
- Copy: names are buttons in a list beside the picture, not on it. Each is 56 px tall with 17 px text and a plus sign. A tap turns the picture and swaps the button for one short sentence. Only one is open at a time. Text fades in 0.3 s and moves in 0.4 s.
- Phone: picture on top. The buttons sit in one row that scrolls sideways.
- Not: the black stage, and a page 67,696 px tall.

**4. [Selkirk CourtStrike 2.0](https://www.selkirk.com/collections/courtstrike-pickleball-shoes)**, a real shoe on sale, [Awwwards nominee of August 20, 2026](https://www.awwwards.com/sites/selkirk-cs-2-0-shoes).
- Copy: four stacked pieces at one tilt. The list of names beside them has the same order, top to bottom.
- Phone: it fails here. You get a flat picture, and never see text and picture together. The "Shop Now" bar covers the outsole.
- Not: a 9-second video of 68,247,513 bytes that cannot run backwards.

**5. [Wise](https://wise.com/us/send-money/)**, a money transfer price.
- Copy: two large numbers you can edit (34 px), and the fee in one line. A tap opens a panel from the bottom: names left, amounts right, dashed lines, a total. It updates as you type.
- Phone: this is the phone design.
- Not: ads that push the page down.

**6. [En-ROADS](https://en-roads.climateinteractive.org/scenario.html)**, version 26.12, December 16, 2026.
- Copy: the picture is on top and the sliders are under it. A grey mark shows where each slider started. A word under it names the value, from "status quo" to "very high". The black base line stays beside your blue line. It has undo, reset and share, and the scenario is in the address.
- Phone: it fails here. At 375 px it sends you to its `/unsupported.html` page.
- Not: about 18 sliders and a welcome pop-up.

**7. [EIA pumps](https://www.eia.gov/petroleum/gasdiesel/)**
- Copy: two plain bars side by side, with shared names between them and thin lines to each slice. Four tints of one blue. This is our "before and after the tariff".
- Phone: it fits at 375 px and the names stay between the bars. That proves the layout.
- Not: at that size the names are 9.2 px and the percentages 7.7 px (mine). Ours need 12 px.

**8. [USDA Food Dollar](https://fooddollar.ers.usda.gov/?navbar_id=bills&tab_id=bill&bill=igb&xf=Xf1000&year=2025)**
- Copy: tabs for picture and table, state in the address.
- Phone and not: the picture only shrinks, and its names cannot be read.

**9. [NPR T-shirt](https://apps.npr.org/tshirt/#/boxes)**
- Copy: a dollar ruler on the left, thin lines from slice to name, dollars lined up on the right, one color in several tints, total at the bottom.
- Phone: the same upright bar still works at 375 px.
- Not: a chart without real text.

**Two warnings about pinned labels.** In [Google's model-viewer example](https://modelviewer.dev/examples/annotations/) the labels overlap at 375 px and run off the left edge. In the [Smithsonian viewer, on a real shoe](https://3d.si.edu/object/3d/athletic-shoes-found-sonoran-desert:0e640a61-b42c-4d71-a5d8-467e936e7d8f), one open label covers about half the shoe on a phone.

### A page plan (mine, for the design step to argue with)

- **Laptop:** shoe on the left, bar with ruler on the right, controls in one strip below. Everything fits on one screen.
- **Phone:** total on top, shoe block about 300 px high, slider, bar with rows, then controls. Keep the total on screen while a control moves. Eight names in a 300 px block get about 37 px each (mine), so 12 px text fits.
- **Rows:** name, dollars, then the range in smaller text. Seven rows: materials, labor, factory, freight, duty, brand, store.
- **Change a tariff:** show two bars on the same ruler, before and after. Mark which slices shrank and how far the total moved. That answers "who pays".
- **Share passed on:** one slider from 0 to 100%, with a mark at our starting value.
- **Part labels:** write them like a factory sheet: name, material, millimetres. Real sheets look like that ([Sneaker Construction 101](https://shoemakersacademy.com/wp-content/uploads/2023/01/Sneaker_Construction_101.pdf), p. 13).
- **Motion:** the slider moves parts at once. The button takes about 1.2 s. Names fade in 0.3 s. If the visitor [asked for less motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion), jump instead.
- **Color:** a cool light background. The shoe in quiet material colors. The bar in tints of one color. One strong color, used only for duty.
- **Type:** [Atkinson Hyperlegible Next](https://github.com/google/fonts/tree/main/ofl/atkinsonhyperlegiblenext), made for [readers with low vision](https://www.brailleinstitute.org/freefont/). Free under OFL 1.1, 114,552 bytes. Digits line up in columns with `font-variant-numeric: tabular-nums` (I checked the file). [Hanken Grotesk](https://github.com/google/fonts/tree/main/ofl/hankengrotesk) (132,892 bytes) is a second choice, and its digits line up by default. Host the file ourselves. Skip Archivo, because UrbanStyle uses it. Skip IBM Plex Sans and [Source Sans 3](https://raw.githubusercontent.com/google/fonts/main/ofl/sourcesans3/OFL.txt): they reserve their names, so a cut-down copy raises a licence question.
- **Touch:** a slider must also work by [tapping the track](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) (WCAG 2.5.7). Targets need [at least 24 x 24 px](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) (WCAG 2.5.8). A native range input does both if we size it.

### What makes a site look like a template, or like AI made it

These lists agree with each other, but most authors sell something: [Anthropic](https://claude.com/blog/improving-frontend-design-through-skills) (November 12, 2025, makes the AI), [Nielsen Norman Group](https://www.nngroup.com/articles/ai-prototyping/) (October 24, 2025), [Supercharge Design](https://supercharge.design/blog/60-signs-of-ai-slop-in-ui-design) (December 18, 2026, sells courses), [Foundra](https://www.foundra.ai/key-reads/llm-ui-smells-does-your-app-look-ai-built-eight-fixes-first-time-founders-december-2026) (December 7, 2026, sells a product).

- **Type:** Inter or Instrument Sans everywhere. One italic serif word in the headline. A typewriter font for normal text.
- **Color:** purple gradients. Or the over-correction: cream background, Fraunces or Playfair, terracotta and sage.
- **Layout:** small badge, big headline, two buttons. Three equal cards. Bento grids. Small capitals above every heading. Numbers like 01, 02, 03 for decoration.
- **Details:** sparkle icons, emoji, arrows on every button, blurred glass, colored left borders, everything fading in on scroll, fake "live" badges.
- **Words:** "not X, it's Y" lines, and statistics with no source.
- **New this year:** the scroll-driven exploded product itself. One [ready-made AI skill](https://www.skills.sh/moh4696/open-3d-skills/exploded-view) for it shows 1.4K installs since October 31, 2026. A [vendor guide](https://aetumi.app/news/exploded-view-product-animation/) (September 8, 2026) calls a button the simplest trigger.

Two live examples to look different from: The Price Behind the Price (cream, Fraunces, green and terracotta, 01 to 04 steps) and Exploded Lens (black, italic serif, typewriter capitals).

---

## 3. The 3D shoe

### Rules that come from licences and law

- **A free licence does not free a logo.** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/legalcode.en), section 2(b)(2), and [CC0](https://creativecommons.org/publicdomain/zero/1.0/legalcode.en), section 4(a), both leave trademarks out.
- **A sole can be a trademark.** In [Converse v. ITC](https://www.wipo.int/wipolex/en/text/581667) (US Federal Circuit, October 30, 2018) the claimed mark was three things: two stripes on the midsole, a toe cap, and a layered toe bumper. So we draw none of them.
- **Even a plain shoe can start a fight.** Allbirds sued Steve Madden in 2017 over the look of a plain wool runner. It ended in a [settlement that was not made public](https://www.legal500.com/intelligence/united-states/intellectual-property/a-tale-of-two-birds-allbirds-ip-and-evolution-to-smartbird) (July 14, 2026). Madden's answer was that the look was [generic](https://www.thefashionlaw.com/allbirds-sues-steve-madden-for-copying-but-does-it-have-a-case/) (February 7, 2018).
- **Sketchfab's own "Free Standard" licence is not open.** [Section 2.2](https://sketchfab.com/licenses) bars sharing the file on its own, so it cannot sit in a public repository.

### The best five models

| | Model, author, date | Licence, and where it says so | Triangles | File | Parts | Brand problems | Login |
|---|---|---|---|---|---|---|---|
| 1 | [Materials Variants Shoe](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/MaterialsVariantsShoe), Shopify for Khronos, 2021 | CC BY 4.0, in LICENSE.md, metadata.json and README. LICENSE.md leaves out logos | 22,700 | 7,833,592 bytes, three colorways | One mesh, 25 loose pieces (mine): laces, upper, tongue, sole can be split. **No insole. Midsole and outsole are one** | Raised word on the sole, a mark on the heel, two slanted bars on each side. A demo shoe 3D people know | No |
| 2 | [Running Shoe Concept](https://sketchfab.com/3d-models/running-shoe-concept-71e1243ea5ae4de5b904e09e92b0c898), pierreB3D, November 2, 2023 | CC BY 4.0, model page | 61,073 | Not confirmed | 8 materials. Loose parts not confirmed | None seen in the pictures | **Yes** |
| 3 | [Running Shoe With Laces](https://sketchfab.com/3d-models/running-shoe-with-laces-223eb82e877c4a558e25fb24f0e3b7f1), Microsoft, April 23, 2015 | CC BY 4.0, model page and inside the file | 57,854 | 1,401,824 bytes | One closed piece. Cannot come apart | None seen | No, through [Objaverse](https://huggingface.co/datasets/allenai/objaverse) |
| 4 | [Sneaker](https://sketchfab.com/3d-models/sneaker-94014ead77a84a3b85976a436c0d7d37), yanix, November 7, 2021 | CC BY 4.0, model page and inside the file | 39,936 | 2,160,100 bytes | Two pieces. Cannot come apart | Small mark on the tongue | No, through Objaverse |
| 5 | [Sneakers](https://poly.pizza/m/2cAXk_gG3Eh), Poly by Google, October 11, 2017 | "Creative Commons Attribution" on the page, CC-BY 3.0 in its data | 35,784 for the pair | 462,004 bytes | Separate laces, tongue, upper, sole. No insole | **Part names inside the file say "converse"** | No |

Only number 1 can be used, and only after work.

### Checked and not used

- **Museums.** Smithsonian: [blue sneakers worn by Wellington Webb](https://3d.si.edu/object/3d/pair-blue-sneakers-worn-wellington-webb-while-campaigning:3ab80a3a-6099-48f7-9861-c454daa048ef) are CC0, but they are ASICS and one single skin. Its Sonoran Desert shoes have usage conditions. Virtual Museums of Małopolska: [Karol Wojtyła's sports shoes](https://sketchfab.com/3d-models/priest-karol-wojtyas-sports-shoes-678f96cfadc741a3b260548eeb75954a) are CC0, 118,620 triangles, one material. A scan has no inside (mine).
- **Research scans.** [Google Scanned Objects](https://research.google/blog/scanned-objects-by-google-research-a-dataset-of-3d-scanned-common-household-items/): 1,030 objects, CC BY 4.0. Its shoes are real brands and single scans.
- **Poly Haven.** Its [list of 522 models](https://api.polyhaven.com/assets?t=models) has one kind of footwear: rubber boots.
- **A trap on Sketchfab.** Roberto Domínguez's sneakers look perfect and say CC BY, for example [Sneaker B33](https://sketchfab.com/3d-models/sneaker-b33-c6d28e9319df456bac2095e13ba2e314). The picture shows the Dior name on the tongue.
- **AI-made.** [Futuristic Sneaker](https://sketchfab.com/3d-models/futuristic-sneaker-5674b812818b4cad942f681a4073e2ce), CC0, November 26, 2026. One material and a logo-like mark on the side.
- **Same shoe, second address.** The [pmndrs shoe configurator](https://github.com/pmndrs/examples/tree/main/examples/shoe-configurator) uses the Khronos shoe, already split by material, 248,280 bytes. It gives no credit for the model. If we use it, credit Shopify and CC BY 4.0.

### Shoe-making references, in millimetres

Sizes come from [RunRepeat](https://runrepeat.com/testing-methodology), a lab that cuts shoes in half (men's US 9). It is one lab. The averages are on its [Samba](https://runrepeat.com/adidas-samba) page (sneakers) and [Ghost 17](https://runrepeat.com/brooks-ghost-17) page (running shoes).

| Part | Everyday sneaker | Running shoe | From |
|---|---|---|---|
| Whole sole, heel / forefoot | 30.5 / 19.6 | 35.6 / 27.2 | RunRepeat |
| Outsole | 5.1 | 3.1 | RunRepeat |
| Insole | 4.9 | 4.4 | RunRepeat |
| Midsole, heel / forefoot | 20.5 / 9.6 | 28.1 / 19.7 | Mine: whole sole minus the two rows above |
| Tongue | 9.6 | 5.8 | RunRepeat |
| Heel padding | 17.8 | no average given | RunRepeat |
| Sole width, forefoot / midfoot / heel | 108.9 / 73.6 / 83.9 | 115.3 / none / 91.2 | RunRepeat |
| Inner length | 272.2 | no average given | RunRepeat |
| Upper leather, toe / vamp / eyestay | 1.8 / 1.5 / 1.3 | | Sneaker Construction 101, p. 13 |
| Lining foam | 4 (2 on another shoe) | | Same, pp. 13 and 14 |
| Heel counter, a stiff sheet in the heel | 2.5 | | Same, p. 14 |
| Lasting board, a sheet under the insole | 1.25 | | Same, p. 16 |
| Laces | 8 wide and flat, or 10 x 1.5 | | Same, pp. 13 and 15 |

The midsole sum works only if the whole sole includes the insole. RunRepeat says it follows World Athletics. The [2020 World Athletics rule](https://www.yleisurheilu.fi/wp-content/uploads/2020/08/C2.1-Technical-Rules-amendment-to-Rule-5.pdf) (p. 3, note i) does include a loose inner sole. That RunRepeat does the same is my reading.

Drawings with part names:

- [Sneaker Construction 101](https://shoemakersacademy.com/wp-content/uploads/2023/01/Sneaker_Construction_101.pdf), Shoemakers Academy, January 21, 2023: names on pp. 6, 8 and 9, a cutaway on p. 10. Copyrighted, and they sell courses. Use names and numbers, not drawings.
- Exploded drawings in US patents: [US 11,395,524 B2](https://patents.google.com/patent/US11395524B2/en) (Nike, 2022), figure 2. [US 9,930,927 B2](https://patents.google.com/patent/US9930927B2/en) (Under Armour, 2018), figure 1, with an outsole of at most about 4 mm and an upper midsole of 8 to 12 mm. [US 8,474,155 B2](https://patents.google.com/patent/US8474155B2/en) (Nike, 2013), figures 4 and 7. Learn the order of the layers. Do not copy the shapes.
- [Nike's own list of part names](https://www.nike.com/a/parts-of-shoe-anatomy), October 20, 2026.

A real pair is far more complex: about [65 parts and more than 360 steps](https://news.mit.edu/2013/footwear-carbon-footprint-0522) (MIT, May 22, 2013). Say on the site that our 8 pieces are a simplification.

### The sole decides the tariff line

The US Customs [footwear guide](https://www.cbp.gov/sites/default/files/assets/documents/2018-Apr/ICP%20Footwear%20%20Final%2004102018.pdf) (September 2017 edition, posted April 10, 2018) says two things that touch our drawing.

- The heading depends on the upper: 6402 rubber or plastic, 6403 leather, 6404 textile (p. 8).
- Some lines depend on a "foxing-like band" (p. 21, and the rubber and plastic lines on p. 34). That is sole material that climbs over the upper by 1/4 inch or more (6.35 mm, mine) in adult sizes. Around 40% of the shoe or less, it does not count. At 60% or more, it does. From 41 to 59%, it depends. Toe bumpers, heel bumpers and midsoles count if they overlap the upper.

The [April 2012 edition](https://www.govinfo.gov/content/pkg/GOVPUB-HS4_100-PURL-LPS73258/pdf/GOVPUB-HS4_100-PURL-LPS73258.pdf) says the same (pp. 7 and 14). So the drawn sole and upper must match the tariff line in `SPEC.md` for each kind of shoe. An expert may check this (mine).

### Three ways to get there

The judgments in this table are mine.

| | Use the Khronos shoe | Build our own | Drawn layers, no 3D |
|---|---|---|---|
| Download | 150,092 bytes without pictures (mine) | No model file. The shape code is 2,862 bytes after gzip (mine) | Not tested, likely smallest |
| Layers | Needs an added insole and a split sole. My test worked: 23 pieces, 22,112 triangles | Exact: laces, upper, overlays, tongue, lining, insole, midsole, outsole | Exact |
| Looks | Best today | The main risk | As good as the drawing. Sharp at any size |
| Turn it around | Yes | Yes | No |
| Change with the kind of shoe | Hard | Easy: sole height, upper material | One drawing per kind |
| Works without WebGL | No | No | Yes |
| Licence | CC BY 4.0, credit Shopify | Ours | Ours |

"Build our own" can mean Blender or code. [Blender 5.3.1](https://mirrors.dotsrc.org/blender/release/Blender5.3/) for Mac is a 359,925,342-byte download. That is over this project's 50 MB limit, so it needs the owner's yes. Its installed size is not confirmed. Code needs no install, and Exploded Lens shows that it can look good.

### Recommendation

**Build our own shoe in code. Keep the cleaned Khronos shoe as backup. Use a drawn side view when 3D fails.**

Why: exact layers, our own licence, no brand marks, no download, and a sole that can follow the tariff line. My test took the sneaker averages above. It gave 32,096 triangles in 8 pieces. My second try read as a plain low sneaker, both whole and apart.

What could go wrong:

- **It looks like a cheap render.** My test had visible seams at heel and toe, and hard edges on the overlays. Stop rule: three rounds, each judged beside the Khronos shoe by someone who has not seen it. If it loses the third, switch.
- **It drifts toward a real shoe.** My test had a toe cap, which must go. In each round ask a fresh viewer which brand it is. "None" is the right answer.
- **The sole contradicts the tariff line.** Set the sole height from the kind of shoe, not by eye.
- **Thin pieces look like paper when apart.** Give every piece a real thickness and closed edges.
- **It may be slow on a cheap phone.** Building the shape took 32 to 80 ms on this Mac (Apple M3). With the JavaScript compiler switched off it took 0.45 to 0.96 s. That is a rough stand-in for a slow phone, not a phone test. If it hurts, build the shape once beforehand and ship it as a file.

---

## 4. The 3D part of the website

### The stack

Newest versions in the npm registry on December 23, 2026: [react 19.3.1](https://registry.npmjs.org/react/latest), [vite 8.4.5](https://registry.npmjs.org/vite/latest) (needs Node 20.19 or 22.12 and up), [three 0.188.0](https://registry.npmjs.org/three/latest). All MIT. Pin exact versions, because three came out two days ago.

My test builds, script after gzip:

| Test page | Bytes |
|---|---|
| React only | 67,593 |
| **Suggested: React first (68,389), then three with our shoe (137,395)** | **205,784** |
| three with a file loader and turning controls, no React | 165,031 |
| React, React Three Fiber and three | 332,834 |
| model-viewer 4.4.0 | 289,255 |

So write one component with plain three and load it after the page can be read. [React Three Fiber](https://registry.npmjs.org/@react-three/fiber/latest) works, but costs about 127,000 bytes more (mine).

### Making a model smaller

Our own shoe needs no model file. This matters for the backup, or if we ship the shape as a file. My tests on the Khronos shoe, one colorway:

| Version | Bytes |
|---|---|
| As shipped | 5,377,480 |
| Pictures at 1024 px in WebP, meshopt | 464,456 |
| Pictures at 1024 px in WebP, Draco | 345,752 |
| No pictures, meshopt | 150,092 (113,428 after gzip) |
| No pictures, Draco | 65,036 (60,261 after gzip) |
| Decoder to add: meshopt / Draco | 7,685 / 74,817 after gzip |

All are far under 5 MB. For a shoe this small, **use meshopt**: with its decoder it is smaller in total (121,113 against 135,078 bytes, mine) and simpler. Tools: [gltfpack](https://github.com/zeux/meshoptimizer/blob/master/gltf/README.md) with `-kn`, which keeps named parts, or [glTF Transform](https://gltf-transform.dev/cli). Its `optimize` command joins parts by default, so turn that off.

### Keeping it smooth on an old phone

- [Draw only when something changes](https://threejs.org/manual/pages/rendering-on-demand.html).
- Cap the pixel ratio at 1.5 on touch screens and 2 on laptops, as Exploded Lens does. A 3x screen means [9 times the pixels](https://threejs.org/manual/pages/responsive.html).
- No pictures, shadows, glass or glow. One material per piece gives 8 draw calls. The [React Three Fiber guide](https://r3f.docs.pmnd.rs/advanced/scaling-performance) advises a few hundred or less.
- Budget: for a 3-second load on a Samsung Galaxy A24 at 9 Mbps, [Alex Russell](https://infrequently.org/2025/11/performance-inequality-gap-2026/) (November 24, 2025) allows 1.2 MiB in total, 0.62 MiB of it script. Our test script is 0.20 MiB (mine).
- Let a finger scroll the page over the shoe. The three controls [block that](https://github.com/mrdoob/three.js/blob/r188/examples/jsm/controls/OrbitControls.js) (`touch-action: none`, line 507). Use `pan-y`, so only a sideways drag turns the shoe.

### When 3D does not work

[WebGL 2 works for 97.26% of users worldwide](https://caniuse.com/webgl2). Three no longer runs on [WebGL 1, since r163](https://github.com/mrdoob/three.js/wiki/Migration-Guide). So about 1 visitor in 36 may see no 3D (mine).

What each visitor sees, in order:

1. The numbers, as an ordinary table. Always there.
2. A drawn side view (SVG) with the same names. It is also the picture shown while 3D loads.
3. The 3D shoe, which replaces the drawing once it is ready.

Three traps. I caused the first two on purpose, and found the third by reading the code:

- **WebGL off, with React Three Fiber's `fallback` setting only:** the whole page went blank. An [error boundary](https://react.dev/reference/react/Component) around the 3D part fixed it. The [React Three Fiber page](https://r3f.docs.pmnd.rs/api/canvas) advises one too. Do this with plain three as well, and [check for WebGL 2 first](https://threejs.org/manual/pages/webgl-compatibility-check.html).
- **The phone drops the 3D memory:** three recovers, but a page that draws only on change stays blank. Listen for `webglcontextrestored` and draw once ([MDN on the lost event](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/webglcontextlost_event)).
- **Hidden requests to other sites:** drei 10.7.9 loads its Draco decoder from Google ([`core/Gltf.js`](https://cdn.jsdelivr.net/npm/@react-three/drei@10.7.9/core/Gltf.js), line 8), and some of its other helpers use outside servers. That breaks our rule that nothing loads from other sites.

Hosting: [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) allows 1 GB per site and about 100 GB a month. Set [`base`](https://vite.dev/guide/static-deploy) to the repository name in Vite.

---

## Where the two blind tests are published

I did not write down any result.

- **Duty collected per pair:** US Census trade data, with fields for calculated duty, quantity and value ([field list](https://api.census.gov/data/timeseries/intltrade/imports/hs/variables.html): `CAL_DUT_MO`, `CON_QY1_MO`, `UNIT_QY1`, `CON_VAL_MO`). The same records are in [USITC DataWeb](https://dataweb.usitc.gov/).
- **What shoe companies say about margins:** their own filings on [SEC EDGAR](https://www.sec.gov/search-filings).
- **Do not open before the rules are frozen:** the UrbanStyle article and [Solereview's tariff article](https://www.solereview.com/effect-of-tariffs/). Both print numbers close to these.

## Also noticed

- For the duties researcher: UrbanStyle names a new Section 301 tariff on Vietnam and China from July 24, 2026. I did not check it at the source. Flexport's dated log is a second lead. [NerdWallet](https://www.nerdwallet.com/business/loans/calculators/tariff-calculator) (April 21, 2026) says businesses can now claim refunds of some tariffs they paid. Check that at the source too.
- For the cost researcher: Solereview's 22 factory prices (2016), the AlixPartners steps (2025), and the yearly reports of shoe factories such as Yue Yuen, which UrbanStyle cites.

---

## Patterns to use

| Pattern | Where it comes from | Where we would use it |
|---|---|---|
| One slider moves all parts along one tilted line, out and back | Mechanical Watch | Taking the shoe apart |
| Shape made in code, each part with its own start | Exploded Lens | The shoe itself |
| Name fades in when its part is 70 to 100% out | Exploded Lens | Part names on a laptop |
| Names only, left and right in turn, stack turned upright | Exploded Lens | Part names on a phone, at 12 px |
| Name is a button beside the picture. One sentence at a time | Apple iPhone 18 Pro | Explaining one piece |
| Dollar ruler, thin lines to names, dollars lined up on the right | NPR T-shirt | The $120 bar |
| Two plain bars with shared names between them | EIA pumps | Before and after a tariff |
| Panel from the bottom: names left, amounts right, total | Wise | The split on a phone |
| Mark where the slider started. Base line stays visible | En-ROADS | Tariff and share passed on |
| Scenario in the address, plus undo, reset, share | En-ROADS, USDA | Sharing a scenario |
| Tabs for picture and table | USDA Food Dollar | Same numbers without 3D |
| "Share passed on" as an input | DexoCalc, TrueValueCalc | Who pays |
| Label as name, material, millimetres | Sneaker Construction 101, p. 13 | Part labels |
| A grade and a source beside each number | UrbanStyle | Every number on the site |
| A dated log of tariff changes | Flexport | The "rates as of" line |

## Still open

1. **Has a big newsroom done this?** I could not open six of them. A person with a browser should look for ten minutes before we claim anything.
2. **Will our own shoe look good enough?** One rough test says it can. Three rounds will tell.
3. **No test on a real old phone.** All speed numbers come from one Mac.
4. **Which tariff line for each kind of shoe?** It decides the sole and the upper we draw. The duties note must answer it.
5. **pierreB3D's shoe:** file size and loose parts are not confirmed, because the download needs a login. If the owner has an account, it is worth one look.
6. **Is our shoe too close to a real design?** Not confirmed. My rules come from two cases, not from a lawyer.
7. **Flexport's result page and Blender's installed size** are not confirmed.
