# Landed

Who gets your $120? Here a sneaker made of glass holds the price of a pair, with a layer of liquid for everyone who gets a part of it. Change the country, the shoe or the US tariff, and see who pays.

A shoe's landed cost is what it has cost once it is through customs. That's where the name comes from.

## What it says

| | 2024 | Today |
|---|---:|---:|
| Store | $48.00 | $47.51 |
| Brand | $25.54 | $25.05 |
| Materials | $12.60 | $12.60 |
| Average discount, which nobody gets | $12.00 | $12.00 |
| Factory | $10.08 | $9.91 |
| US tariff, with port fees | $5.73 | $9.17 |
| Workers | $5.32 | $5.32 |
| Shipping | $0.73 | $0.73 |
| **List price** | **$120.00** | **$122.29** |

This is a knit running shoe from Vietnam, before sales tax, and "today" is December 23, 2026. All amounts are estimates, and the site shows a likely range for each. The second column takes it that the factory pays 5% of the rise and shoppers pay 70% of the rest. Nobody seems to have measured that for shoes, so you can change both.

## How good is it?

What counts as a pass was fixed before anyone opened a result.

- **The bill of a whole company: missed.** The model worked out what the new tariffs cost ten shoe companies. Only 2 of the 10 bills came within about a third of what the company says itself, and 7 had to. So don't use it for a whole company.
- **What factories get: passed, but only just.** US customs sometimes prints a shoe's factory price. In the middle of 30 such shoes it is 21.2% of the list price. The model says 23.3%, and 20% to 26.7% was a pass. Three of the 30 look like wholesale prices, and without them it would have missed.
- **What customs charged: passed.** In months with one steady rate, 93% of the tariff table's rates are within half a point of what customs charged, on $168 billion worth of shoes in all. In 2026, only 64% are.

All three lean the same way, so the tariff here is probably a little too high. Going by the last two alone, it would be about 12% smaller. The numbers stay as they are, because they were fixed before the tests.

[Every shoe, every company and every miss](docs/RESULTS.md)

## How it works

The model follows one pair from the factory to you. The factory asks for a part of the list price. Freight, the tariff and two small port fees come on top, and the tariff is a percentage of the factory's price. Then the brand and the store add their parts. When the tariff goes up, the factory cuts its price a little, shoppers pay a part of the rest, and the brand and the store split what is left.

- **It was written twice**, in TypeScript for the site and in Python, by two AI agents who shared only [the rules](docs/SPEC.md). For 100 made-up pairs the two give the same 16,304 numbers.
- **The likely ranges** come from 2,000 runs, each with another mix of the low and high costs in the sources.
- **Every cost has its source** in [the note on costs](docs/research/costs.md), and every tariff in [the note on duties](docs/research/duties.md). The weakest one is the average discount: nobody publishes it.
- **The page loads no library.** The glass, the liquid and their light are worked out by [its own shaders](src/glass/shaders.js).

## What it can't tell you

- **What any real shoe costs to make.** Brands keep that secret, and one model can be far from the middle.
- **Who pays for shoes in particular.** That is why both shares are yours to set.
- **When prices move,** or how many pairs are sold after they do.
- **Whether a tariff is a good idea.** Jobs, trade talks and what other countries do are not in it.

[All the limits](docs/SPEC.md#6-what-it-cant-tell-you)

## Run it yourself

You need [Node.js](https://nodejs.org) 24 or newer, and Python 3 for the second version of the model.

```sh
npm install
npm run dev          # the site
npm test             # the model, the page and the three checks, on made-up cases
npm run test:twice   # both versions of the model against each other
```

These run the three tests on real records again, and write the results page:

```sh
node check/customs.ts
node check/prices.ts
node check/companies.ts
node check/results.ts
```

| Folder | What is in it |
|---|---|
| `docs/` | The rules, the results, the credits, and the research with its sources |
| `data/` | Every cost and every tariff the model uses |
| `src/model/` | The model |
| `src/page/`, `src/glass/` | The page and the glass shoe |
| `check/` | The second version of the model, and the tests against the real world |
| `tests/` | The real records: imports, factory prices, list prices, company reports |

## How it was made

I picked the question and the look. Claude, Anthropic's AI model, wrote the code, the model and the documents. Its reviewers were AI too, so no human economist has checked it yet. If you find a mistake, please open an issue.

## Data and licenses

- **Imports:** US Census Bureau records, from the US International Trade Commission's [DataWeb](https://dataweb.usitc.gov/).
- **Factory prices:** rulings by US Customs and Border Protection, from [CROSS](https://rulings.cbp.gov/). List prices are linked one by one in [the results](docs/RESULTS.md).
- **Company figures:** the companies' own reports and calls, linked in the results.
- **The shoe:** adapted from [Materials Variants Shoe](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/MaterialsVariantsShoe) by Shopify, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [What was changed](docs/CREDITS.md)
- **The letters:** [Funnel Display](https://github.com/Dicotype/Funnel), SIL Open Font License.
- **Code:** [MIT](LICENSE).
