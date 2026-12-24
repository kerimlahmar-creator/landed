# Landed: how it works

This document is the law. The code follows it. Where they differ, the code is wrong.

Sources are written as [costs 2], which means section 2 of [the note on costs](research/costs.md), or [duties 2], the same in [the note on duties](research/duties.md). "Choice" means that nobody measured it and I decided.

## 1. The question

You pay $120 for a pair of sneakers. Who gets the money? And when the tariff, the country or the shoe changes, who pays?

The pair here is an ordinary low sneaker with laces, men's size 9. A contract factory abroad makes it, it comes to the United States by ship, and a store that the brand doesn't own sells it. Costs are those of 2024, in US dollars, per pair, before sales tax. It is no real model of any brand.

**Two situations.** The model always works on a pair *before* and a pair *after*. The list price belongs to the pair before.

## 2. What goes in

### 2.1 What the visitor sets

| Name | Values | At the start |
|---|---|---|
| `price` | list price before, $40 to $200 | 120 |
| `country` | VNM, CHN, IDN, KHM, IND | VNM |
| `upper` | textile, plastic, leather | textile |
| `use` | sport, casual | sport |
| `band` | true if rubber climbs the side by a quarter inch or more, around at least 60% of the shoe | false |
| `tariff` | `2024`, `2025-10`, `today`, `proposed`, or a number from 0 to 200 | before: `2024`. After: `today` |
| `shopper_share` | how much of the rise in cost the shopper pays, 0 to 1 | 0.70 |
| `factory_share` | how much of the tariff the factory absorbs by cutting its price, 0 to 0.5 | 0.05 |

`country`, `upper`, `use`, `band` and `tariff` are set separately for before and after. The rest are shared.

- 70% and 5% are what the Congressional Budget Office assumes for all goods [duties 4]. I found no study that measured either for shoes.
- The shopper's slider runs from nothing to everything. Studies of other goods put this share anywhere from about 7% (two big stores, 2018 to 2020) over 45% (five big stores, the first months of 2025) to nearly all of it (official prices, 2025).
- The factory's slider runs from 0 to a half, the lowest and highest results found.
- `data/costs.json` lists these studies under `studies`, so that the page can mark them on the sliders.

### 2.2 The cost numbers

They live in `data/costs.json`, and nowhere else. `mid` is used for every main number. `low` and `high` are only for the ranges.

| Id | What it is | low | mid | high | Source |
|---|---|---|---|---|---|
| `fob` | Factory price of the Vietnam pair, as a share of the list price | 0.20 | 0.23333 (7/30, so $28 of $120) | 0.26667 (4/15) | [costs 4] |
| `materials` | Materials, share of the factory price | 0.36 | 0.45 | 0.55 | [costs 1] |
| `workers` | Pay of the people who make the shoe, share of the factory price | 0.10 | 0.19 | 0.25 | [costs 2] |
| `running` | Everything else the factory spends: workshop costs 0.12, office and development 0.13 | 0.11 | 0.25 | 0.32 | [costs 3] |
| `factory_profit` | Factory profit before tax, share of the factory price | 0.02 | 0.11 | 0.21 | [costs 3] |
| `effort` | Work per pair in another country, against Vietnam. Also covers doubt about the pay figures | 0.7 | 1 | 1.3 | Choice |
| `freight` | Sea freight and insurance, as a multiple of the 2024 figure for the country | 0.7 | 1 | 1.5 | [costs 5] |
| `wholesale` | What the store pays the brand, share of the list price | 0.45 | 0.50 | 0.55 | [costs 7] |
| `brand_costs` | What the brand spends on running itself, share of the wholesale price | 0.25 | 0.30 | 0.40 | [costs 6] |
| `brand_tax` | Income tax, share of the brand's profit | 0.13 | 0.20 | 0.27 | [costs 6] |
| `discount` | Average discount, share of the list price | 0.02 | 0.10 | 0.19 | [costs 9] |
| `store_costs` | What the store spends on running itself, share of the price paid | 0.32 | 0.37 | 0.42 | [costs 8] |

| Country | Employer's cost of one hour, 2024 | Freight and insurance per pair, 2024 |
|---|---|---|
| VNM | $2.18 | $0.73 |
| CHN | $5.22 | $0.48 |
| IDN | $2.78 | $0.62 |
| KHM | $1.56 | $0.32 |
| IND | $2.17 | $0.76 |

Hours are from [costs 2], freight from [costs 5].

Fixed splits, only for showing detail. They have no range, because the sources are too thin for one:
- **Materials by part:** upper 0.39, midsole 0.17, laces and trim 0.16, outsole 0.11, box and labels 0.08, glue 0.05, insole 0.04 [costs 1]. This is the average of three makers, if Yue Yuen's "other" holds its boxes and glue. No maker's figures match it exactly.
- **Running the factory:** workshop 0.48, office and development 0.52 (from 0.12 and 0.13).
- **Brand costs:** marketing 0.30, warehouses 0.20, design 0.04, staff, offices and the rest 0.46 [costs 6].
- **Store costs:** staff 0.40, rent 0.25, the rest 0.35 [costs 8].

### 2.3 The tariff table

It lives in `data/duties.json`, and nowhere else. It holds:
- **`lines`:** the base rate of every tariff line, in percent of customs value plus cents per pair.
- **`extras`:** every extra duty since January 1, 2017. Each has a country, the lines it covers, the percent, a way of adding (`add` or `raise_to`), the first and last day, and the rules for goods already at sea.
- **`proposed`:** the rates proposed on December 3, 2026.
- **`cut_by_congress`:** 24 lines where Congress lowered the duty for some of the shoes from October 13, 2018 to December 31, 2020 ([Public Law 115-239](https://www.govinfo.gov/content/pkg/PLAW-115publ239/html/PLAW-115publ239.htm)). Only test 1 uses this.
- **`sea_days`:** the shortest and longest trip by ship, in days. China 15 to 45. Vietnam, Indonesia and Cambodia 20 to 45. India and Bangladesh 25 to 45. Italy 14 to 25. From a freight company's table for the West and East Coast ([Dimerco](https://dimerco.com/blog-post/a-guide-to-international-freight-transit-times-from-asia-to-usa/), opened December 23, 2026). It has no row for Cambodia (I use its Southeast Asia row) or Bangladesh (India's). Italy: 14 days is the quickest ship from Genoa to New York on [Fluent Cargo](https://fluentcargo.com/routes/genoa-it/new-york-us) (opened the same day), 25 is a choice. Only test 1 uses this.

Both data files are made from the two notes by `scripts/make-data.mjs`.

## 3. What it does

Everything is worked out in full precision. Rounding happens only on the screen (3.8).

### 3.1 Which tariff line

`V` is the customs value of the pair: the factory price before any cut (`cost` in 3.3).

| Upper | Condition | V over $12 | V over $6.50, up to $12 | V over $3, up to $6.50 | V up to $3 |
|---|---|---|---|---|---|
| leather | | 6403.99.60 | 6403.99.60 | 6403.99.60 | 6403.99.60 |
| plastic | band is false | 6402.99.31 | 6402.99.31 | 6402.99.31 | 6402.99.31 |
| plastic | band is true | 6402.99.90 | 6402.99.80 | 6402.99.79 | 6402.99.69 |
| textile | use is sport | 6404.11.90 | 6404.11.89 | 6404.11.79 | 6404.11.59 |
| textile | use is casual | 6404.19.90 | 6404.19.89 | 6404.19.79 | 6404.19.59 |

From [duties 1]. `band` changes nothing for textile and leather, and `use` changes nothing for plastic and leather. The leather line is the men's one. A women's or unisex leather shoe pays 10% instead of 8.5%.

### 3.2 The tariff on one day

For line `l`, country `c`, day of entry `d`, day of loading `m`, and customs value `V`:

1. The base duty is `V x percent / 100 + cents / 100`.
2. An extra duty counts if it is for `c`, covers `l`, and `first <= d <= last`. No last day means it still runs.
3. Its percent is the listed one, unless one of its rules for goods at sea fits. A rule has `loaded_before`, `entered_before` and `percent`. It fits if `m < loaded_before` and `d < entered_before`. If several fit, the one with the earliest `loaded_before` counts. A rule may also change `raise_to` into `add`.
4. `add`: the percent is added. All percents are taken on `V`, so they add up and never multiply.
5. `raise_to`: only what is missing is added. That is `max(0, percent - b)`, where `b` is the base duty in percent of `V`.
6. `duty(V) = V x (base percent + extras) / 100 + base cents / 100`.

**The settings of `tariff`:** `2024` is July 1, 2024. `2025-10` is October 15, 2025. `today` is December 23, 2026. In all three, `m = d`. `proposed` is `today` with the "forced labor" duty replaced by the proposed rate for that country: VNM 35, CHN 20, IDN 18, KHM 18, IND 25. China's 7.5% stays on its lines. A number means: that many points on top of the base rate, instead of every extra duty.

**`t`, the whole rate** as a share of value: `t = duty(cost) / cost`.

**Port fees** are 0.3464% plus 0.125% of customs value, so 0.4714% [duties 3]. The first has a cap per shipment, which I leave out. That is worth a few cents on a dear pair and nothing on most.

### 3.3 The factory price

For the pair before and the pair after alike, with `P = price`:

    base     = fob x P                                  the Vietnam pair
    total    = materials + workers + running + factory_profit
    mat      = base x materials / total
    work_V   = base x workers / total
    run      = base x running / total
    prof     = base x factory_profit / total
    work     = work_V                                   if country is VNM
             = work_V x wage(country) / wage(VNM) x effort     otherwise
    cost     = mat + work + run + prof
    F        = cost x ((1 + t_2024) / (1 + t)) ^ factory_share
    cut      = cost - F

- With the middle values `total` is 1. In the ranges it isn't, so the four shares are scaled to add up.
- `t_2024` is the whole rate for the same line and country in July 2024. The costs are those of 2024, so the factory only gives something up for tariffs added since then. If the tariff is lower than in 2024, `cut` is negative and the factory gains.
- `cut` comes out of the factory's profit, which may turn into a loss.
- The line is picked with `cost`, not with `F`.
- Only pay changes with the country. Materials, running costs and profit stay the same in dollars. That is a choice, and a rough one.

### 3.4 To the store

    freight  = freight_2024(country) x freight
    duty     = F x (base percent + extras) / 100 + base cents / 100
    fees     = F x 0.004714
    landed   = F + freight + duty + fees

### 3.5 The split of the pair before

    wholesale    = wholesale x P
    paid         = P x (1 - discount)
    brand gets   = wholesale - landed
    brand costs  = brand_costs x wholesale
    brand tax    = brand_tax x max(0, brand gets - brand costs)
    brand profit = brand gets - brand costs - brand tax
    store gets   = paid - wholesale
    store costs  = store_costs x paid
    store profit = store gets - store costs            before the store's own income tax
    discount     = P - paid                            nobody gets this
    list         = P

### 3.6 The split of the pair after

    rise         = landed_after - landed_before        may be negative
    paid         = paid_before + shopper_share x rise
    wholesale    = wholesale_before + rise - (1 - shopper_share) x rise / 2
    list         = P + shopper_share x rise

Brand costs, store costs and the discount keep their dollars from before. The rest follows as in 3.5. So the brand and the store each take half of what the shopper doesn't pay. That half is a choice: I found no evidence either way.

### 3.7 Who pays

    bill.duty     = (duty + fees) after - (duty + fees) before
    bill.making   = cost_after - cost_before
    bill.freight  = freight_after - freight_before
    bill.total    = the sum of the three
    pays.shopper  = shopper_share x rise
    pays.brand    = (1 - shopper_share) x rise / 2
    pays.store    = the same as pays.brand
    pays.factory  = cut_after - cut_before

`bill.total` always equals the four `pays` together. If only the tariff changes, `bill.total` is what the US Treasury gains per pair.

**Across studies:** `pays` is worked out again with `shopper_share` at 0.07 and at 1, everything else as set. These are the lowest and highest results found. The page shows both beside the main answer.

### 3.8 Ranges, and what is shown

**Range.** 2,000 mixes of the twelve numbers in 2.2, in the order of the table. Mix `i` runs from 21 to 2020. Number `j` uses the `j`-th of the primes 2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37 as its base:

    halton(i, b):   f = 1, r = 0;  while i > 0:  f = f / b;  r = r + f x (i mod b);  i = floor(i / b)
    u = halton(i, prime_j)
    k = (mid - low) / (high - low)
    value = low + sqrt(u x (high - low) x (mid - low))            if u < k
          = high - sqrt((1 - u) x (high - low) x (high - mid))    otherwise

The model runs on each mix. For every output, sort the 2,000 results and take the 100th and the 1,900th. What the visitor sets is never varied. The range isn't a probability that anyone measured, since low and high are my reading of the sources. The page calls it "likely between".

**Rounding.** Dollars are shown to the cent. The list price is rounded to the nearest cent, and half a cent goes up. The rows of a split must add up to the list price that is shown: cut every row down to whole cents (towards minus infinity), then give the missing cents, one each, to the rows that lost the most. If two lost the same, the higher row on the list comes first.

**Losses.** With a very high tariff the brand, the store or the factory can end below zero. The number is shown as a loss. A bar can't draw it, so the bar leaves that slice out and says so.

**Example to check against.** Price 120, all settings as at the start, so Vietnam, knit, sport, from 2024 to today:

| | Before | After |
|---|---|---|
| Rate | 20% | 32.5% |
| Materials, workers, running, factory profit | 12.60, 5.32, 7.00, 3.08 | 12.60, 5.32, 7.00, 2.94 |
| Factory price | 28.00 | 27.8616 |
| Freight | 0.73 | 0.73 |
| Duty and port fees | 5.7320 | 9.1864 |
| Landed | 34.4620 | 37.7780 |
| Brand gets | 25.5380 | 25.0406 |
| Store gets | 48.00 | 47.5026 |
| Discount | 12.00 | 12.00 |
| List price | 120.00 | 122.3212 |

The bill is $3.4544: the shopper pays 2.3212, the brand and the store 0.4974 each, the factory 0.1384.

## 4. What comes out

In dollars per pair. Each number has `mid`, `low` and `high`.

- **`before` and `after`:** `materials`, `workers`, `running`, `factory_profit`, `freight`, `duty`, `fees`, `brand_costs`, `brand_tax`, `brand_profit`, `store_costs`, `store_profit`, `discount`. These add up to `list`. Also `cost`, `factory_price`, `landed`, `wholesale`, `paid`, `list`.
- **`change`:** `bill` and `pays` as in 3.7, and `pays_low_share` and `pays_high_share` for the shopper's share at 0.07 and 1 (middle only).
- **`rate`,** for before and after: the line, base percent, base cents, each extra duty with its name and percent, and the whole rate `t` (middle only).

A setting outside its limits is an error, never a guess.

## 5. How it is judged

Three tests, all locked before anyone opened a result. `docs/RESULTS.md` is written by a script and starts with what the model got wrong. All three are reported whatever comes out. A real mistake in the code or in a table gets fixed, everything runs again, and both results stay on record. No number in section 2 changes because of a test.

### Test 1: what US customs really charged (the main test)

**The question.** Does the tariff table with its rules give the rate that shoes really paid?

- **Records:** US imports for consumption by tariff line, country, rate code and month, from January 2017 to the newest month published: pairs, customs value, calculated duty. From the US International Trade Commission's DataWeb, as a guest. If that fails, the same records from the Census Bureau's monthly files.
- **Which ones:** all lines in `data/duties.json`, and China, Vietnam, Indonesia, Cambodia, India, Bangladesh and Italy. Mexico is out, because the records don't say which pairs met the trade agreement. A line in one country in one month is one *case*. It counts if its customs value is at least $100,000.
- **Left out,** decided before anyone opened a result. `RESULTS.md` says how much value each of these takes away, and shows the second one apart:
  - Rows with rate codes 70 and 79. There the records give a value but no duty was worked out ([Census](https://www.census.gov/foreign-trade/reference/rpcodes.html)).
  - The 24 lines in `cut_by_congress` from October 2018 to December 2020. The records don't say which pairs got the lower duty.
  - Cases where the records hold back a number of pairs, if the line has a duty in cents. `V` would be wrong.
- **Real rate:** calculated duty divided by customs value, in percent.
- **Predicted rate:** `V` is customs value divided by pairs. Take every day of the month as the day of entry, and for each day every whole number of days at sea from the shortest to the longest in `sea_days`. The prediction is the plain average of `100 x duty(V) / V` over all of them. The line is given, not picked.
- **Quiet cases:** every day and trip gives the same rate. **Moving cases:** all others.
- **Rival:** the rate printed in the law on the 15th of that month, for goods loaded that day.

**Pass,** if all three hold:
1. At least 90% of quiet cases are within half a point.
2. In moving cases since February 2025, the middle miss (median) is at most 2 points.
3. That middle miss is at least a quarter smaller than the rival's.

**What a perfect version would score.** Nearly all quiet cases, since the law is exact and only odd entries differ. In moving cases nobody knows on which days the ships came in. With invented ships, a perfect table missed by 1.1 points in the middle case, and the rival by 3.7.

### Test 2: factory prices that customs made public

**The question.** The whole split rests on one secret number: the factory gets 20% to 27% of the list price. Is that right for real shoes?

When a company asks US customs how a shoe will be taxed, the answer is published, and some answers print the shoe's factory price.

- **Which ones:** the 826 rulings in `tests/rulings.json`. These are all rulings from January 2012 to December 23, 2026 that a public search finds for `footwear AND "f.o.b"`.
- **A shoe counts if** the ruling gives an exact F.O.B. price for that style (not only "over $12"), puts it in one of the lines 6402.91, 6402.99, 6403.91, 6403.99, 6404.11 or 6404.19, and describes a shoe for adults with laces and a closed toe and heel. Out: boots, slippers, sandals, safety shoes, and shoes with cleats or spikes.
- **The chain must be the one drawn here,** with a brand and then a store. If only the brand itself or one store chain sells the shoe, there is one margin instead of two. Whoever looks for the list price also settles this, still without the factory price. Those shoes are shown apart and don't count.
- **List price:** the maker's full US price for that style, before any sale, from a page that can be linked. Whoever looks for it is not told the factory price. No price found, or a list price under $40 or over $250: the shoe doesn't count, and is listed.
- **Measure:** the middle (median) of factory price divided by list price.
- **Rival:** the best-known breakdown, a 2014 handout by a Nike manager: 25%.

**Pass:** the middle lies from 0.20 to 0.267. **Miss:** it doesn't. **Can't tell:** fewer than 12 shoes. Also shown, not judged: every shoe, how far they spread, and whether the model's 23.3% or the rival's 25% is closer.

**What a perfect version would score.** If real shoes spread as widely as I expect (7 points either way), a right model passes with 15 shoes 88 times in 100, and with 25 shoes 94 times. A model that is wrong by 5 points passes about 20 times in 100, and one that is wrong by 7 or more under 10 times.

### Test 3: what shoe companies say tariffs cost them

**The question.** Do the split and the table together give the right size of the bill for a whole company?

- **Which ones:** the companies in section 6 of [the note on duties](research/duties.md) that made at least half of their sales with shoes, by their last yearly report before February 2025. Each needs a figure for the cost of the new tariffs before price rises or supplier discounts, in money or in points of margin, for a named quarter or year that ended between September 30, 2025 and March 31, 2026. If there are several, the longest period counts, then the latest statement.
- **Predicted:** `US sales in that period x cost of sales as a share of sales x customs value as a share of landed cost x average extra rate`.
  - US sales: from the same report. If only North America or the Americas are given, that, and say so.
  - Cost of sales as a share of sales: whole company, last full year before February 2025.
  - Customs value as a share of landed cost: `factory_price / landed` of the pair before, at the start settings: 0.8125.
  - Average extra rate: extra duties that began in 2025 or later, line 6404.11.90, averaged over the days of the period moved back by the company's days of stock (365 x stock / cost of sales, same yearly report), with days at sea as in test 1. Countries are weighted by the company's own shares, from the same yearly report. If it gives none, by US shoe imports in 2024.
- **All of these inputs are collected and committed before anyone opens a company's figure.**
- **Measure:** predicted divided by stated. A hit is from 2/3 to 3/2.
- **Rival:** the extra rate times US sales, a common mistake.

**Pass:** at least two thirds are hits, and the middle ratio is from 0.75 to 1.33. **Can't tell:** fewer than 5 companies.

**What a perfect version would score.** The stated figures are rounded and each company counts its own way. I expect a perfect version to land within a quarter of them, so it would pass. The test can only catch mistakes bigger than about a third.

### Who already knew what

- **The rules were written by an AI, Claude.** It may have seen some of these numbers in training. It remembers roughly what Nike, and perhaps others, said about tariff costs. So Nike is shown in test 3 but not counted, and test 3 counts for less than the other two.
- For test 1 nobody opened a duty column. The base rates and dates are law, so quiet cases were expected to fit.
- For test 2, the factory prices of six shoes stood in the research note, without list prices. The rule about the chain came after the fact-check, which showed that shorter chains give the factory a bigger part. While checking whether the test could work, a script counted rulings with every amount hidden.

### Looked at before the rules were written, so not a test

`RESULTS.md` shows these too, under this name:
- **The chain against US national accounts of 2017:** landed 35.5%, wholesale 19.7%, retail 43.3% of what people paid, sales tax included [costs, "The whole chain"]. The model has 31.9%, 23.6% and 44.4% of what is paid before tax.
- **Shoe prices in shops.** The official index moved -0.1% from November 2024 to November 2025, and +3.6% in the year after [duties 4]. The model has no clock, but it expects dearer shoes after a tariff like that of 2025. In the first year that didn't happen.
- **Import prices of shoes** dipped 1.4% in spring 2025, were back by July, and rose 1.7% over the first of those years [duties 4]. That fits a small `factory_share`.

## 6. What it can't tell you

- **What any real shoe costs to make.** Brands keep that secret. The middle numbers are for an ordinary $120 pair, and one model can be far off.
- **Cheap and very expensive shoes.** The shares are assumed to be the same at every price. The further from $120, the rougher.
- **What the materials do to the cost.** Knit, plastic and leather cost the same here. Only the tariff changes.
- **What moving to another country really costs.** Only pay and freight change. New suppliers, skills, delays and local materials are left out.
- **Made in the United States.** Labor alone could be anything from about $10 to $60 or more a pair with the numbers I found [costs 2]. That is too wide to draw.
- **When prices move.** The model has a before and an after, and no clock. Prices in shops follow slowly, and they fall more slowly than they rise.
- **How many pairs are sold.** Dearer shoes sell less. Everything here is per pair sold.
- **Shoes that the brand sells itself.** The brand then keeps the store's part and also pays for the shop. The split between the two is not drawn.
- **Refunds.** The Supreme Court struck down the 2025 tariffs. Importers who ask get the money back, and shoppers don't. The setting `2025-10` shows what was paid at the time.
- **Who pays for shoes in particular.** I found no study that measured it. The two sliders are there for that reason.
- **Whether a tariff is a good idea.** Jobs, trade talks and other countries' answers are not in here.

## 7. Changes
| Date | Section | What changed | Why |
|---|---|---|---|
