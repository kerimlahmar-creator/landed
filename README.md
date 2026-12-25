# Landed

Who gets your $120? Here a sneaker made of glass holds the price of a pair, with a layer of liquid for everyone who gets a part of it. Change the country, the shoe or the US tariff, and see who pays.

**[Open the site](https://kerimlahmar-creator.github.io/landed/)**

This is one of my two projects about tariffs. The other is [Bale](https://github.com/kerimlahmar-creator/bale), a 3D globe of the world's used clothes, with a model of what a tariff does to that trade.

[![A sneaker made of glass, filled with layers of colored liquid. The red knob goes up from 32.5% to 146.8%. The red layer, the US tariff, swells, and what no longer fits runs over the top onto the table.](docs/pictures/landed.gif)](https://kerimlahmar-creator.github.io/landed/film/landed.mp4)

This is a part of [a silent film](https://kerimlahmar-creator.github.io/landed/film/landed.mp4) of 50 seconds.

A shoe's landed cost is what it has cost once it is through customs. That's where the name comes from.

## What it says

| | 2024 | December 2026 |
|---|---:|---:|
| Store | $48.00 | $47.51 |
| Brand | $25.54 | $25.05 |
| Materials | $12.60 | $12.60 |
| Factory | $10.08 | $9.91 |
| US tariff, with port fees | $5.73 | $9.17 |
| Workers | $5.32 | $5.32 |
| Shipping | $0.73 | $0.73 |
| **What you pay** | **$108.00** | **$110.29** |
| Average discount, which nobody gets | $12.00 | $12.00 |
| **List price** | **$120.00** | **$122.29** |

This is a knit running shoe from Vietnam that a store buys and sells on, before sales tax. **Only the tariff is that of December 23, 2026.** Pay, freight and the accounts of companies are of 2024, and some of the shares behind them are older. So the second column isn't what a pair costs today. All amounts are estimates, and the site shows a likely range for each.

**Who pays for the rise is an assumption.** In the second column the factory pays 5% of the rise and shoppers pay 70% of the rest. The US [Congressional Budget Office](https://web.archive.org/web/20260211194322id_/https://www.cbo.gov/system/files/2026-02/61882-Outlook-2026.pdf) assumes that US importers pass on that much at first. For all goods together it expects 95%, because US makers raise their prices too. Studies of prices in shops go from 7% to more than all of it. For shoes alone there is only [a hint](https://www.federalreserve.gov/econres/notes/feds-notes/detecting-tariff-effects-on-consumer-prices-in-real-time-part-II-accessible-20260408.htm): 12% by February 2026, worked out here from one row of a table. It is probably too low by now. So you can change both.

## How good is it?

What counts as a pass was fixed before anyone opened a result.

- **What shoe companies say tariffs cost them: missed.** The model worked out the tariff bill of ten shoe companies before anyone working on it saw what they say themselves. Only 2 of the 10 bills came within about a third of the company's own figure, and 7 had to. So don't use it for a whole company. The AI that wrote the rules may have seen some of these figures in training, so this test counts for less than the other two.
- **Factory prices that customs made public: passed, but only just.** In the middle of 30 real shoes, the factory got 21.2% of the list price. The model says 23.3%, and 20% to 26.7% was a pass. It hangs on a few shoes. Three from Adidas look like wholesale prices, and three others are for rock climbing. Without either three, the middle is 19.4%, a miss. And some of the list prices are best guesses.
- **What customs records show: passed, for all years together.** In months with one steady rate, 93% of the tariff table's rates are within half a point of the records, on $168 billion worth of shoes in all. That is easy where no extra duty is due: there it is 98.5%, and with one it is 75.0%. In 2026, it is only 64%. By value it would be 90%, and 48% in 2026. The shoe that the site opens with is one of the misses: in all 11 steady months since October 2025, the table was 0.5 to 2.4 points too high for it.

![Three charts. First: how many of the table's rates are within half a point of customs records. 96% to 99% in 2017 to 2024, 76% in 2025 and 64% in 2026, and 90% was needed. Second: what the factory got of the list price of 30 shoes. The middle is 21.2%, and the model says 23.3%. Third: the model's tariff bill of ten companies, divided by what they say. It goes from 0 to 5.23, and only two are close enough.](docs/pictures/tests.jpg)

**The tariff here is probably a little too high.** The customs records show that clearly: in 2026 they hold 2.7% less duty than the table expects. The other two tests lean the same way, but 30 shoes and ten companies are few, so that can be chance. Put together, the last two tests allow for a tariff from 23% smaller to 1% bigger. The numbers stay as they are, because they were fixed before the tests.

None of the three tests can say who pays for the rise.

[Every shoe, every company and every miss](docs/RESULTS.md)

## How it works

The model follows one pair from the factory to you. The factory asks for a part of the list price. Freight, the tariff and small port fees come on top, and the tariff is a percentage of the factory's price. Then the brand and the store add their parts. When the tariff goes up, the factory cuts its price a little, shoppers pay a part of the rest, and the brand and the store split what is left in half.

- **It was written twice**, in TypeScript for the site and in Python, by two AI agents who shared only [the rules](docs/SPEC.md) and [the data](data/). For 101 made-up pairs and 7,956 made-up shipments, the two give the same 47,308 numbers.
- **The likely ranges** come from 2,000 runs, each with another mix of the low and high costs in the sources.
- **Every cost has its source** in [the note on costs](docs/research/costs.md), and every tariff in [the note on duties](docs/research/duties.md). The weakest one is the average discount: nobody publishes it.
- **The page loads no library.** The glass, the liquid and their light are worked out by [its own shaders](src/glass/shaders.js).

## What it can't tell you

- **What any real shoe costs to make.** Brands keep that secret, and one model can be far from the middle.
- **Who pays for shoes in particular.** Nobody has measured it well.
- **What happens if markups are percentages.** Here the brand and the store add dollars. If they add a percentage, shoppers pay for the tariff and more.
- **When prices move,** or how many pairs are sold after they do.
- **How the court case ends.** At the end of 2026 a US court was still deciding whether the newest duty is legal, and that duty is all of the rise since 2024.
- **Whether a tariff is a good idea.** Jobs, trade talks and what other countries do are not in it.

[All the limits](docs/SPEC.md#6-what-it-cant-tell-you)

## Run it yourself

You need [Node.js](https://nodejs.org) 24.2 or newer, and Python 3 for the second version of the model.

```sh
npm install
npm run dev          # the site
npm test             # the model, the glass shoe, the numbers on the page, and the three tests on made-up cases
npm run test:twice   # both versions of the model against each other
npm run test:page    # the finished page, used the way visitors use it. Needs Google Chrome
```

This works out all the results again from the real records, and says whether they still match [the results page](docs/RESULTS.md):

```sh
node check/results.ts --check
```

To write the results again instead, run `check/customs.ts`, `check/prices.ts` and `check/companies.ts`, then the same three with `-after` in their names, and then `check/results.ts` without `--check`.

| Folder | What is in it |
|---|---|
| `docs/` | The rules, the results, the credits, and the research with its sources |
| `data/` | Every cost and every tariff the model uses |
| `src/model/` | The model |
| `src/page/`, `src/glass/` | The page and the glass shoe |
| `check/` | The second version of the model, the tests against the real world, and the one of the page |
| `tests/` | The real records: imports, factory prices, list prices, company reports |

## How it was made

I picked the question and the look. AI agents wrote the code, the model and the documents. That is about 8,000 lines of code, not counting empty ones: 4,100 in TypeScript, 2,200 in Python, 1,100 in JavaScript, and the rest in CSS and HTML. The first version took 39 commits. The reviewers were AI agents too, so no human economist has checked it yet. If you find a mistake, please open an issue.

## Data and licenses

- **Imports:** US Census Bureau records, from the US International Trade Commission's [DataWeb](https://dataweb.usitc.gov/).
- **Factory prices:** rulings by US Customs and Border Protection, from [CROSS](https://rulings.cbp.gov/). List prices are linked one by one in [the results](docs/RESULTS.md).
- **Company figures:** the companies' own reports and calls, linked in the results.
- **The shoe:** adapted from [Materials Variants Shoe](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/MaterialsVariantsShoe) by Shopify, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [What was changed](docs/CREDITS.md)
- **The letters:** [Funnel Display](https://github.com/Dicotype/Funnel), SIL Open Font License.
- **Code:** [MIT](LICENSE).
