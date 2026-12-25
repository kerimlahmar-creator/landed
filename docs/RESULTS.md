# How it did

Written by `check/results.ts` from the numbers in `tests/results`. Nobody edits this file by hand. What counts as a pass was fixed in [the rules](SPEC.md#5-how-it-is-judged) before anyone opened a result.

## What it got wrong

- **Test 3 missed.** Only 2 of 10 bills lie between two thirds and one and a half times what the company says itself, and two thirds of them had to. The middle one is 1.38 times the company's figure. So this model is no good for the bill of a whole company.
- **Test 3 doesn't miss because of one choice.** The rules left some points open. Read 5 other ways, it still misses, with 1 to 3 hits.
- **The model may get the timing wrong.** The bills of Birkenstock, Weyco and Rocky Brands are too low, and these are the companies whose stock lasts longest, 170 days or more. The rules take it that every shoe was brought in that long before it was sold. But that is a guess made after the test, and bills that are too high begin at 168 days. Why the other 7 are too high, this test can't say.
- **Test 2 passed only just.** 3 of its 30 shoes, all Adidas, were to come [from Dubai](https://rulings.cbp.gov/ruling/N340597), for a company that isn't Adidas. It paid more than half the list price, which looks like a wholesale price and not what a factory gets. The rules didn't foresee that, so they count. Without them the factory gets 19.4% in the middle, and the test would have missed.
- **Test 2 also hangs on climbing shoes.** 3 of its shoes, the Advance, Altura and Mantra by Butora, are made for rock climbing, and aren't what most people would call a sneaker. The rules let them in. Without them the middle is 19.4%, and without them and the Adidas shoes 18.8%. Both would have been a miss.
- **The tariff in dollars on the site is probably a little too high.** The customs records show that clearly: for 2026 they hold 2.7% less duty than the table expects. The other two tests lean the same way, but that can be chance. In the middle, real factories get 21.2% of the list price and not 23.3%, but the true middle could be anything from 18.4% to 24.2%. And the middle bill of 10 companies is 1.38 times their own figure. Put together, tests 1 and 2 allow for a tariff from 23% smaller to 1% bigger. One thing points the other way: in the US national accounts of 2017, shoes had cost 35.5% of the shoppers' price once they were through customs, and in the model it is 31.9%.
- **None of the three looks at who pays.** That the factory pays 5% of the rise and shoppers 70% of the rest is an assumption. The nearest thing to a check is the official price index for shoes, at the end of this page.
- **The tariff table is worst in the years that matter most.** In 2025, only 76.3% of the quiet cases are within half a point. In 2026, only 63.9% of the quiet cases are within half a point. The 93.1% for all years together comes from the calm ones.
- **When it is off, it is nearly always too high:** in 925 of 982 quiet cases. In 2026 the records hold 2.7% less duty than the table expects.
- **Most of the 93.1% is the easy part.** In 10,909 of the quiet cases no extra duty is due, so the rate is just the one in the law, and there 98.5% are within half a point. In the 3,257 with an extra duty it is 75.0%, and by value 68.4% of $39.14 billion. Before 2025, when only China had one, it was 93.2%. Since then it is 65.7%.
- **The shoe that the site opens with is one of the misses.** It is line 6404.11.90 from Vietnam. In all 11 quiet months since October 2025 the table was 0.5 to 2.4 points too high for it. In the 70 quiet months before February 2025 it missed 3 times.
- **Counted in dollars, the table does worse.** The test counts each case once, however many shoes came in. By value, 89.8% are within half a point and not 93.1%, and in 2026 it is 47.6% and not 63.9%.
- **In 982 of 14,166 quiet cases** the table is off by more than half a point. The biggest by value: 6404.11.90 from Vietnam in 2026 (the records say 31.1%, the table 32.2%); 6404.11.90 from Vietnam in 2025 (the records say 36.0%, the table 36.9%); 6404.11.90 from China in 2018 (the records say 19.4%, the table 20.0%).
- **The worst month is 2025-05,** with a middle miss of 2.36 points.
- **30 shoes are few for test 2.** If they were drawn at random from all shoes, the true middle would lie between 18.4% and 24.2% 9 times in 10. Those are number 11 and number 20 of the 30. So the true middle could be the model's 23.3%, and it could also be under the 20% that was needed.
- **Some list prices in test 2 are best guesses.** For 5 of the 30 shoes, the note beside the price says that it may be for another version or another year. Without them the middle is 23.5%. For one of them, The Phillips by People Footwear, a price of $85.00 was reported too, on a page that nobody could open. With that, the middle is 20.2%. And 2 shoes by L.L.Bean count only because a second look found that other shops sell them too. Without them it is 20.2%, and with both changes 19.2%, a miss.
- **A lot hangs on single brands in test 2.** With any one of the 16 brands left out, the middle lies between 19.2% and 23.4%. Without Adidas, or without Butora, the test would have missed. Without any one of the other 14, it still passes.
- **The factory's part in the model is probably a little too high.** The model says 23.3%, and the middle of the real shoes is 21.2%. If each brand counts once, it is 20.0%. The model stays as it is, because its numbers were fixed before the test.
- **Single shoes are far from the middle.** Only 7 of 30 lie in the range that the model shows. The factory's part goes from 12.1% to 60.0%.
- **The bill that is furthest off:** Birkenstock. The model says €0, the company €6.3 million.

## Test 1: what customs records show

Does the tariff table give the rate in the import records? One line in one country in one month is a case. In a quiet case, every day of the month has the same rate. In a moving one, it depends on the day a ship came in and the day it was loaded. The records hold the duty as it was worked out from the import papers. What was paid in the end, after corrections and refunds, isn't in them.

**Passed, for all years together.** 15,095 cases from 2017-01 to 2026-10, with shoes worth $167.87 billion. From October 2018 to December 2020, 24 of the 54 lines are left out, the one that the site opens with among them, because Congress had cut the duty on some of the shoes in them.

| Mark | Needed | Got | Reached |
|---|---:|---:|---:|
| Quiet cases within half a point | at least 90% | 93.1% | yes |
| Middle miss in moving cases since February 2025 | at most 2 points | 1.09 points | yes |
| The same, against the rival | at most 3.02 points | 1.09 points | yes |

The rival is the rate printed in the law on the 15th of the month. Its middle miss is 4.02 points. Nobody can hit the moving cases exactly, because the records don't say on which day a ship came in. With invented ships, a perfect table misses by 0.82 points and the rival by 3.27.

### Country by country

| Country | Quiet cases | Within half a point | Moving cases | Middle miss | The rival's |
|---|---:|---:|---:|---:|---:|
| Bangladesh | 762 | 93.6% | 52 | 1.24 | 4.24 |
| China | 4,069 | 91.3% | 266 | 1.32 | 5.22 |
| Indonesia | 1,810 | 96.1% | 135 | 0.90 | 4.07 |
| India | 1,246 | 93.7% | 78 | 1.62 | 6.85 |
| Italy | 1,503 | 97.1% | 58 | 1.79 | 1.95 |
| Cambodia | 2,039 | 93.2% | 156 | 0.79 | 3.49 |
| Vietnam | 2,737 | 91.0% | 174 | 0.89 | 3.23 |

### Year by year

The last two columns weren't judged. They show whether the misses cancel out in dollars.

| Year | Quiet cases | Within half a point | Worth of the shoes | Duty in the records | Duty by the table |
|---|---:|---:|---:|---:|---:|
| 2017 | 1,655 | 98.6% | $19.67 billion | $2.37 billion | $2.39 billion |
| 2018 | 1,444 | 97.0% | $16.81 billion | $2.04 billion | $2.06 billion |
| 2019 | 734 | 95.5% | $4.86 billion | $733.8 million | $745.2 million |
| 2020 | 721 | 97.5% | $3.68 billion | $595.2 million | $594.8 million |
| 2021 | 1,738 | 98.2% | $20.41 billion | $2.76 billion | $2.78 billion |
| 2022 | 1,810 | 98.6% | $26.82 billion | $3.66 billion | $3.69 billion |
| 2023 | 1,710 | 98.7% | $18.93 billion | $2.48 billion | $2.49 billion |
| 2024 | 1,781 | 99.2% | $20.58 billion | $2.73 billion | $2.74 billion |
| 2025 | 1,286 | 76.3% | $19.78 billion | $4.99 billion | $5.07 billion |
| 2026 | 1,287 | 63.9% | $16.33 billion | $4.02 billion | $4.14 billion |

### Month by month, while rates were moving

The last column is above zero when the records hold more duty than the table expects.

| Month | Cases | Middle miss | The rival's | Records above the table |
|---|---:|---:|---:|---:|
| 2025-02 | 41 | 0.72 | 8.59 | 0.36 |
| 2025-03 | 37 | 1.88 | 4.00 | -1.72 |
| 2025-04 | 151 | 0.62 | 9.89 | 0.20 |
| 2025-05 | 131 | 2.36 | 4.23 | -1.85 |
| 2025-08 | 90 | 0.73 | 8.62 | 0.24 |
| 2025-09 | 107 | 1.19 | 2.83 | 0.08 |
| 2025-11 | 38 | 0.91 | 2.42 | -0.58 |
| 2026-02 | 165 | 1.28 | 3.13 | 0.13 |
| 2026-07 | 159 | 0.83 | 1.28 | -0.11 |

### Quiet cases that missed

The 20 biggest by value, out of 291. All of them are in `tests/results/customs.json`.

| Tariff line | Country | Year | Months | Worth | In the records | By the table |
|---|---:|---:|---:|---:|---:|---:|
| 6404.11.90 | Vietnam | 2026 | 8 | $1.71 billion | 31.1% | 32.2% |
| 6404.11.90 | Vietnam | 2025 | 4 | $764.9 million | 36.0% | 36.9% |
| 6404.11.90 | China | 2018 | 9 | $708.9 million | 19.4% | 20.0% |
| 6402.99.90 | Vietnam | 2026 | 8 | $626.1 million | 31.1% | 32.2% |
| 6402.99.90 | Vietnam | 2022 | 10 | $541.6 million | 19.1% | 20.0% |
| 6404.19.90 | Vietnam | 2026 | 8 | $529.1 million | 20.0% | 21.5% |
| 6403.99.90 | Vietnam | 2026 | 4 | $432.5 million | 19.7% | 20.7% |
| 6404.11.90 | Indonesia | 2026 | 6 | $413.6 million | 28.8% | 30.0% |
| 6404.11.90 | Vietnam | 2018 | 3 | $392.7 million | 19.5% | 20.0% |
| 6402.99.90 | Vietnam | 2021 | 8 | $371.0 million | 19.2% | 20.0% |
| 6403.91.60 | Vietnam | 2026 | 7 | $364.3 million | 20.0% | 20.6% |
| 6402.99.90 | Vietnam | 2025 | 5 | $349.5 million | 34.3% | 35.3% |
| 6403.99.60 | Vietnam | 2026 | 4 | $332.2 million | 18.2% | 19.1% |
| 6402.99.90 | Vietnam | 2018 | 9 | $315.1 million | 19.3% | 20.0% |
| 6403.91.60 | China | 2019 | 4 | $296.9 million | 22.0% | 23.5% |
| 6403.99.90 | Vietnam | 2025 | 3 | $281.0 million | 29.0% | 30.0% |
| 6403.91.90 | China | 2019 | 4 | $274.8 million | 23.3% | 25.0% |
| 6403.99.90 | China | 2026 | 8 | $256.0 million | 29.1% | 30.1% |
| 6404.11.90 | China | 2021 | 6 | $234.8 million | 26.7% | 27.5% |
| 6404.11.90 | Indonesia | 2021 | 5 | $234.0 million | 19.2% | 20.0% |

### Left out, as decided before

| What | Cases or rows | Worth |
|---|---:|---:|
| Rows for which the records work out no duty (codes 70 and 79) | 2,481 | $369.0 million |
| Cases worth less than $100,000 | 8,018 | $198.0 million |
| Lines with a duty in cents, where the records hold back some pairs | 0 | $0 |
| The 24 lines that Congress cut in part, October 2018 to December 2020 | 2,241 | $31.30 billion |

Of those last cases, 85.0% are within half a point. Their middle miss is 0.00 points.

### Looked at afterwards, so not a test

Why is the table too high? In 2026, 341 of the 465 quiet cases that missed are right if only the shoes count that came in with an extra duty. So for some shoes only the base duty was worked out: 9.3% of the worth in those cases. The records don't say why. In 2025 that explains only 93 of 305. What is behind the others is not known.

Most of these misses are small. Within 1 point are 83.7% of the quiet cases in 2025 and 79.6% in 2026, and within 2 points 91.0% and 92.5%.

## Test 2: factory prices that customs made public

Does the factory get 20% to 27% of the list price? Some customs rulings print a shoe's factory price. One AI agent took those out of the rulings. Others looked for the list prices without knowing them. One more went through all the links, put some prices right, and dropped those that it couldn't confirm anywhere. A few that stayed are best guesses. The notes in `tests/list-prices.csv` say which. The records name the company that asked customs. For four shoes that is HMH, which only distributed them, so they stand here under their brand, Butora.

**Passed.** In the middle of 30 shoes, the factory gets 21.2% of the list price. The rules allow 20% to 26.7%, from at least 12 shoes.

Half of the shoes lie between 18.0% and 27.7%. The model says 23.3%, the best-known breakdown 25%, and the model is closer. If each of the 16 brands counts once, the middle is 20.0%.

26 of the list prices are from the ruling's year or one year off, 3 are further off, and 1 has no year. For 76 more shoes that fit the rules, nobody found a US list price, so the test leans towards brands whose old prices are still on the web.

| Shoe | Ruling | Year | Factory price | List price | Factory's part |
|---|---:|---:|---:|---:|---:|
| Diesel S-Racer LC Y02873 P4438 H8960 | [N326863](https://rulings.cbp.gov/ruling/N326863) | 2022 | $27.30 | [$225.00](https://web.archive.org/web/20250118195526/https://shop.diesel.com/en/sneakers/s-racer-lc-blue/Y02873P4438H8960.html) | 12.1% |
| Veja AW21 Condor 2 CL 012658 A | [N318926](https://rulings.cbp.gov/ruling/N318926) | 2021 | $20.16 | [$160.00](http://web.archive.org/web/20211028102508/https://www.veja-store.com/en_us/condor-2-alveomesh-natural-parme-jaune-fluo-cl0102658.html) | 12.6% |
| Veja AW21 Marlin/LT 102614B | [N318926](https://rulings.cbp.gov/ruling/N318926) | 2021 | $25.69 | [$180.00](http://web.archive.org/web/20220120174554/https://www.veja-store.com/en_us/marlin-lt-v-knit-nil-oxford-grey-lt1002614.html) | 14.3% |
| Melissa 32548 Melissa Kick Off | [N309765](https://rulings.cbp.gov/ruling/N309765) | 2020 | $23.00 | [$139.00](https://web.archive.org/web/20200926142103/https://www.shopmelissa.com/p/melissa-kick-off-sneaker/32548) | 16.5% |
| Salomon C1570 XA PRO 3D CSWP | [N275798](https://rulings.cbp.gov/ruling/N275798) | 2016 | $24.00 | [$145.00](https://thetrek.co/gear-review-salomon-xa-pro-3d-cs-wp-trail-runners/) | 16.6% |
| Melissa 32615 Melissa Be + Hello Kitty | [N309877](https://rulings.cbp.gov/ruling/N309877) | 2020 | $23.00 | [$135.00](https://web.archive.org/web/20200615204858/https://shopmelissa.com/32615-melissa-be-hello-kitty) | 17.0% |
| Eastland Beacon | [N341987](https://rulings.cbp.gov/ruling/N341987) | 2024 | $14.32 | [$80.00](https://web.archive.org/web/20250315051256/https://eastlandshoe.com/products/mens-beacon-sneaker) | 17.9% |
| Diesel S-Serendipity Sport Y02868 P5179 H9440 | [N326863](https://rulings.cbp.gov/ruling/N326863) | 2022 | $35.00 | [$195.00](https://web.archive.org/web/20220313015613/https://shop.diesel.com/en/sneakers/s-serendipity-sport/Y02868P4431.html) | 17.9% |
| People Footwear NC-01H Phillips High | [N266300](https://rulings.cbp.gov/ruling/N266300) | 2015 | $15.98 | [$89.00](https://web.archive.org/web/20160502093630/http://footwearnews.com/2015/focus/athletic-outdoor/people-footwear-phillips-high-sneakers-release-172628/) | 18.0% |
| Sam Edelman Nash/556824 | [N341161](https://rulings.cbp.gov/ruling/N341161) | 2024 | $14.50 | [$79.95](https://web.archive.org/web/20260214181406/https://www.zappos.com/p/womens-circus-ny-by-sam-edelman-nash/product/9993867) | 18.1% |
| Melissa 32354 VWA + Brighton Sneaker | [N309879](https://rulings.cbp.gov/ruling/N309879) | 2020 | $28.50 | [$155.00](https://web.archive.org/web/20200614194326/https://shopmelissa.com/32354-vivienne-westwood-anglomania-melissa-brighton-sneaker) | 18.4% |
| Rockport SCI7729 | [N319182](https://rulings.cbp.gov/ruling/N319182) | 2021 | $22.27 | [$120.00](https://web.archive.org/web/20220816111828/https://www.rockport.com/products/cobb-hill-women-s-skylar-bungee-sneaker-black) | 18.6% |
| Melissa 32568 Melissa Glow Ad | [N309881](https://rulings.cbp.gov/ruling/N309881) | 2020 | $15.00 | [$79.00](https://web.archive.org/web/20200626052200/https://shopmelissa.com/32568-melissa-glow) | 19.0% |
| Crocs On the Clock Sneaker W 209476-0WC | [N333130](https://rulings.cbp.gov/ruling/N333130) | 2023 | $13.61 | [$69.99](https://web.archive.org/web/20240917222529/https://www.crocs.com/p/on-the-clock-work-sneaker/209476.html) | 19.4% |
| Nfinity Nfinity Flyte | [N304834](https://rulings.cbp.gov/ruling/N304834) | 2019 | $22.98 | [$109.99](https://web.archive.org/web/20200810152423/https://www.nfinity.com/products/flyte) | 20.9% |
| Nfinity Nfinity Beast Mid Top | [N304834](https://rulings.cbp.gov/ruling/N304834) | 2019 | $25.75 | [$119.99](https://web.archive.org/web/20200804054840/https://www.nfinity.com/products/beast-mid-top) | 21.5% |
| People Footwear NC-01 The Phillips | [N274418](https://rulings.cbp.gov/ruling/N274418) | 2016 | $13.96 | [$59.99](https://www.tillys.com/product/people-footwear-the-phillips-really-black-shoes/353702178.html) | 23.3% |
| HOKA Anacapa Low GTX 1122017 | [N327208](https://rulings.cbp.gov/ruling/N327208) | 2022 | $36.37 | [$155.00](https://ir.deckers.com/news-events/press-releases/detail/584/hoka-one-one-launches-the-all-new-anacapa-mid-low-gtx) | 23.5% |
| Butora Mousai | [N330553](https://rulings.cbp.gov/ruling/N330553) | 2023 | $30.10 | [$124.95](https://web.archive.org/web/20230601214240/https://butorausa.com/products/mousai) | 24.1% |
| Skechers 64943 | [N281154](https://rulings.cbp.gov/ruling/N281154) | 2017 | $15.75 | [$65.00](http://web.archive.org/web/20170727145717/http://www.shoezoo.com/skechers-men-s-porter-zevelo-64943-blu.html) | 24.2% |
| Butora Advance | [N322579](https://rulings.cbp.gov/ruling/N322579) | 2021 | $19.50 | [$79.00](http://web.archive.org/web/20210515181338/https://butorausa.com/products/advance) | 24.7% |
| L.L.Bean 5663484 Eco Bay Knit Sneaker Lace Up Women's | [N320252](https://rulings.cbp.gov/ruling/N320252) | 2021 | $24.60 | [$89.00](https://web.archive.org/web/20220520111425/https://www.llbean.com/llb/shop/126638?page=womens-eco-bay-knit-sneaker-lace-up-womens&bc=474-630&feat=630-GN1&csp=f&pos=20) | 27.6% |
| Butora Mantra | [N322578](https://rulings.cbp.gov/ruling/N322578) | 2021 | $41.65 | [$149.90](http://web.archive.org/web/20210422130923/https://butorausa.com/products/mantra) | 27.8% |
| Butora Altura | [N322579](https://rulings.cbp.gov/ruling/N322579) | 2021 | $45.00 | [$159.90](http://web.archive.org/web/20210515173049/https://butorausa.com/products/altura) | 28.1% |
| Salewa 63447 Men's Firetail 3 | [N283764](https://rulings.cbp.gov/ruling/N283764) | 2017 | $39.73 | [$139.00](https://gearinstitute.com/gear-review/salewa-men-s-firetail-3/) | 28.6% |
| Salewa 64408 Men's Ultra Train | [N283764](https://rulings.cbp.gov/ruling/N283764) | 2017 | $43.17 | [$140.00](https://andrewskurka.com/salewa-ultra-train-review-hiking-running-shoe/) | 30.8% |
| L.L.Bean 5745445 Everywhere Explorer Shoe | [N333210](https://rulings.cbp.gov/ruling/N333210) | 2023 | $38.34 | [$99.00](https://web.archive.org/web/20250117235742/https://www.llbean.com/llb/shop/129193) | 38.7% |
| Adidas IG1636 Gazelle Indoor Glow Orange Shadow Violet | [N340597](https://rulings.cbp.gov/ruling/N340597) | 2024 | $63.00 | [$120.00](https://web.archive.org/web/20240508204903/https://www.adidas.com/us/gazelle-indoor-shoes/IG1636.html) | 52.5% |
| Adidas IE0419 Gazelle Bold WMNS Purple | [N340597](https://rulings.cbp.gov/ruling/N340597) | 2024 | $63.00 | [$120.00](https://web.archive.org/web/20240323232905/https://www.adidas.com/us/gazelle-bold-shoes/IE0419.html) | 52.5% |
| Adidas ID0493 Samba OG | [N340597](https://rulings.cbp.gov/ruling/N340597) | 2024 | $60.00 | [$100.00](https://web.archive.org/web/20240703221107/https://www.adidas.com/us/samba-og-shoes/ID0493.html) | 60.0% |

### Shown apart: only one company earns on these

Shoes that only the brand itself or one store chain sells. There is one margin instead of two, so the factory should get a bigger part. In the middle it gets 23.7%.

| Shoe | Ruling | Year | Factory price | List price | Factory's part |
|---|---:|---:|---:|---:|---:|
| Macy's INC-LORENZO100134275 | [N319288](https://rulings.cbp.gov/ruling/N319288) | 2021 | $14.90 | [$79.99](https://www.dealdoodle.com/shop/inc-international-concepts-mens-shoes) | 18.6% |
| Macy's Al-Elston | [N318672](https://rulings.cbp.gov/ruling/N318672) | 2021 | $11.75 | [$59.99](https://www.dealdoodle.com/shop/alfani-mens-sneakers) | 19.6% |
| Macy's SS-Kiva | [N319553](https://rulings.cbp.gov/ruling/N319553) | 2021 | $10.75 | [$49.99](https://www.dealdoodle.com/shop/sun-stone-mens-lace-up-shoes) | 21.5% |
| REI 22945 Traverse | [N314396](https://rulings.cbp.gov/ruling/N314396) | 2020 | $33.29 | [$150.00](https://web.archive.org/web/20210922141820/https://gearjunkie.com/footwear/rei-footwear-traverse-hiking-boots-review) | 22.2% |
| Bala Twelves | [N314823](https://rulings.cbp.gov/ruling/N314823) | 2020 | $32.75 | [$130.00](https://www.formula4media.com/articles/bala-stands-for-the-impossible-balance-nurses-face-every-day) | 25.2% |
| REI 22494 Beyonder | [N314396](https://rulings.cbp.gov/ruling/N314396) | 2020 | $29.23 | [$110.00](https://web.archive.org/web/20220804031901/https://www.rei.com/product/188951/rei-co-op-beyonder-shoes-womens) | 26.6% |
| Magellan Outdoors 175535 JW Signature Boat Performance | [N327492](https://rulings.cbp.gov/ruling/N327492) | 2022 | $13.65 | [$49.99](https://web.archive.org/web/20230321214250/https://www.academy.com/p/magellan-outdoors-mens-pro-fish-jw-signature-performance-boat-shoes) | 27.3% |
| REI 22947 Flash | [N314396](https://rulings.cbp.gov/ruling/N314396) | 2020 | $40.45 | [$130.00](https://web.archive.org/web/20211230140506/https://www.rei.com/product/188950/rei-co-op-flash-hiking-boots-mens) | 31.1% |

### Left out

Each shoe is counted at the first point where it fell out.

| Why | Shoes |
|---|---:|
| Not for adults, no laces, or open at the toe or heel, or the ruling doesn't say | 493 |
| On a tariff line that isn't one for sneakers | 92 |
| No list price found | 76 |
| A boot, slipper, sandal, safety shoe, or a shoe with cleats | 43 |
| A newer ruling takes its place | 35 |
| List price under $40 or over $250 | 2 |
| Two prices for one style | 2 |

## Test 3: what shoe companies say tariffs cost them

Do the split and the tariff table together give the right size of the bill for a whole company? The model's bills were worked out from yearly reports and the tariff table, and committed, before anyone who worked on them had seen the companies' own figures. Another AI agent had collected those and kept them apart.

**Missed.** 2 of 10 bills lie between two thirds and one and a half times the company's own figure (two thirds of them were needed). The middle one is 1.38 times it (0.75 to 1.33 was needed).

This test counts for less than the other two. The AI that wrote the rules may have seen some of these figures in training. Nike's was partly known, so it is shown and doesn't count.

| Company | Period | New duties | The model's bill | The company says | Model / company | Hit |
|---|---:|---:|---:|---:|---:|---:|
| Birkenstock | fiscal year 2025 | 0.0% | €0 | [€6.3 million](https://www.sec.gov/Archives/edgar/data/1977102/000119312525323615/birk-ex99_1.htm), 0.3 points of margin | 0.00 | **no** |
| Weyco | year 2025 | 5.4% | $5.6 million | [$16.0 million](https://www.sec.gov/Archives/edgar/data/106532/000110465926027690/weys-20251231x10k.htm) | 0.35 | **no** |
| Rocky Brands | year 2025 | 2.9% | $6.8 million | [$10.9 million](https://www.fool.com/earnings/call-transcripts/2026/04/21/rocky-brands-rcky-q4-2025-earnings-transcript/) | 0.62 | **no** |
| Crocs | year 2025 | 8.4% | $63.9 million | [$52.5 million](https://www.sec.gov/Archives/edgar/data/1334036/000133403626000006/crox-20251231.htm), 1.3 points of margin | 1.22 | yes |
| ASICS | year 2025 | 5.5% | $16.2 million | [$13.3 million](https://assets.asics.com/system/libraries/4078/Consolidated%20Financial%20Summary%20For%20The%20Third%20Quarter%20and%20The%20Nine%20Months%20Ended%20September%2030,%202025_with%20script.pdf) | 1.22 | yes |
| Deckers | fiscal year 2026 | 14.7% | $168.8 million | [$110.0 million](https://www.fool.com/earnings/call-transcripts/2026/01/29/deckers-deck-q3-2026-earnings-call-transcript/) | 1.53 | **no** |
| On | first quarter of 2026 | 14.0% | CHF 20.2 million | [CHF 8.3 million](https://www.fool.com/earnings/call-transcripts/2026/05/12/on-onon-q1-2026-earnings-call-transcript/), 1 points of margin | 2.43 | **no** |
| Steve Madden | year 2025 | 19.4% | $156.2 million | [$55.1 million](https://www.sec.gov/Archives/edgar/data/913241/000162828026032774/shoo-20260331.htm) | 2.84 | **no** |
| Wolverine World Wide | fiscal year 2025 | 9.6% | $38.7 million | [$10.0 million](https://www.fool.com/earnings/call-transcripts/2026/02/26/wolverine-www-q4-2025-earnings-call-transcript/) | 3.87 | **no** |
| Genesco | fiscal year 2026 | 10.1% | $83.7 million | [$16.0 million](https://www.fool.com/earnings/call-transcripts/2026/06/01/genesco-gco-q1-2027-earnings-transcript/) | 5.23 | **no** |
| Genesco, only the brands it imports itself (doesn't count) | fiscal year 2026 | 10.1% | $19.1 million | [$16.0 million](https://www.fool.com/earnings/call-transcripts/2026/06/01/genesco-gco-q1-2027-earnings-transcript/) | 1.19 | yes |
| Nike (doesn't count) | third quarter of fiscal 2026 | 20.2% | $457.5 million | [$338.4 million](https://s1.q4cdn.com/806093406/files/doc_financials/2026/q3/NIKE-Inc-Q3FY26-OFFICIAL-Transcript.pdf), 3 points of margin | 1.35 | yes |

The rival is a common mistake: the extra duty times the US sales. It hits 2 of 10, and its middle bill is 3.94 times the company's figure.

Sales are those in the US (Birkenstock, Weyco, Rocky Brands, Crocs, ASICS, Deckers, Steve Madden, Wolverine World Wide); Americas (On); North America (Genesco, Nike); own brands (Genesco, only the brands it imports itself). No shares by country in the yearly report, so US shoe imports of 2024 stand in: Weyco, Rocky Brands, ASICS, Deckers, Wolverine World Wide, Genesco, Genesco, only the brands it imports itself.

### How the rules were read, settled before the figures were opened

- **Genesco** runs shops that mostly sell other companies' brands, and its figure covers only the brands it imports itself. The rules say the company's US sales, so all of them count here, although that makes the bill too big. The row with only its own brands stands beside it and doesn't count.
- **Weyco's and Genesco's** figures are what they paid at customs, not what had reached their cost of sales by then.
- **Deckers' and ASICS's** figures are forecasts that they made shortly before the end of the year in question. Neither has given the final amount in so many words.
- **Crocs and Steve Madden** give a number for only part of what they buy: 52% (Vietnam and China) and 77% (China). Those parts are scaled up to 100%, so Steve Madden counts as all China, which makes its bill bigger.
- **Birkenstock's** stock lasts 307 days, so by the rules nothing that it sold in its year had paid a new duty yet, and the bill is zero. That was clear before its figure was opened: it could only miss.
- **Shoes made in Germany or Portugal** take Italy's rates, because the whole EU has one tariff deal. A company's countries that aren't in the tariff table are left out, and the others are scaled up to 100%.

### Figures that aren't in the source word for word

Three were worked out from what the company says, so a search for the number finds nothing.

- **Wolverine World Wide, $10.0 million.** Its call says that tariffs will cost about $60 million in 2026, and that this is $50 million more than in 2025.
- **Genesco, $16.0 million.** Its call says that it expects $23 to $25 million back, and that about two thirds of that is for the year before.
- **ASICS, $13.3 million.** Its report says 2.0 billion yen.
- **Crocs, Birkenstock, On and Nike** give points of margin. The table shows them, and what they come to in money on the sales of that period.

### Read another way

Worked out after the test, so it doesn't count. Each row changes one of the choices above.

| Reading | Hits | Middle | Verdict |
|---|---:|---:|---:|
| Genesco with only the brands it imports itself | 3 of 10 | 1.22 | missed |
| Crocs and Steve Madden: the part without a country comes from where US imports do | 2 of 10 | 1.44 | missed |
| without Weyco, whose figure is what it paid at customs | 2 of 9 | 1.53 | missed |
| without the two forecasts, Deckers and ASICS | 1 of 8 | 1.82 | missed |
| without Birkenstock, whose bill could only be zero | 2 of 9 | 1.53 | missed |

### Left out

| Company | Why |
|---|---:|
| Caleres | figures for named periods are after countermeasures and cover one division |
| Designer Brands | no figure for a named period |
| Skechers | no figure for tariffs alone; stopped filing reports in March 2026 |
| Puma | figures for the named year are after countermeasures |
| Adidas | figures for the named year and quarter are after countermeasures; the one before them covers half a year |
| VF | less than half of sales are shoes |
| Under Armour | less than half of sales are shoes |
| Columbia | less than half of sales are shoes |
| Amer Sports | less than half of sales are shoes |

## Looked at before the rules were written, so not a test

- **The chain against US national accounts of 2017:** landed 35.5%, wholesale 19.7%, retail 43.3% of what people paid, sales tax included. The model has 31.9%, 23.6% and 44.4% of what is paid before tax.
- **Shoe prices in shops,** by [the official index](https://fred.stlouisfed.org/series/CUUR0000SEAE). From July to December 2025, shoes cost 0.9% more on average than a year before. October is missing, because no prices were collected from October 1 to November 12. From July to November 2026 they cost 3.5% more than in 2025. The model has no clock. For the tariff of October 2025 it expects a list price that is 3.0% higher. So in the first months, prices in shops rose by less than that.
- **Import prices of shoes** dipped 1.4% in spring 2025, were back by July, and rose 1.7% over the first of those years. That fits a factory that takes on little of the tariff.
