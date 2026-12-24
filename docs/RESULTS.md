# How it did

Written by `check/results.ts` from the numbers in `tests/results`. Nobody edits this file by hand. What counts as a pass was fixed in [the rules](SPEC.md#5-how-it-is-judged) before anyone opened a result.

## What it got wrong

- **The tariff table is worst in the years that matter most.** In 2025, only 76.3% of the quiet cases are within half a point. In 2026, only 63.9% of the quiet cases are within half a point. The 93.1% for all years together comes from the calm ones.
- **When it is off, it is nearly always too high:** in 925 of 982 quiet cases. In 2026 customs charged 2.7% less than the table expects.
- **In 982 of 14,166 quiet cases** the table is off by more than half a point. The biggest by value: 6404.11.90 from Vietnam in 2026 (customs charged 31.1%, the table says 32.2%); 6404.11.90 from Vietnam in 2025 (customs charged 36.0%, the table says 36.9%); 6404.11.90 from China in 2018 (customs charged 19.4%, the table says 20.0%).
- **The worst month is 2025-05,** with a middle miss of 2.36 points.

## Test 1: what US customs really charged

Does the tariff table give the rate that shoes really paid? One line in one country in one month is a case. In a quiet case, every day of the month has the same rate. In a moving one, it depends on the day a ship came in and the day it was loaded.

**Passed.** 15,095 cases from 2017-01 to 2026-10, with shoes worth $167.87 billion.

| Mark | Needed | Got | Reached |
|---|---:|---:|---:|
| Quiet cases within half a point | at least 90% | 93.1% | yes |
| Middle miss in moving cases since February 2025 | at most 2 points | 1.09 points | yes |
| The same, against the rival | at most 3.02 points | 1.09 points | yes |

The rival is the rate printed in the law on the 15th of the month. Its middle miss is 4.02 points. With invented ships, a perfect table missed by 1.1 points and the rival by 3.7.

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

| Year | Quiet cases | Within half a point | Worth of the shoes | Tariff charged | Tariff by the table |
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

The last column is above zero when customs charged more than the table expects.

| Month | Cases | Middle miss | The rival's | Customs above the table |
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

| Tariff line | Country | Year | Months | Worth | Charged | By the table |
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

Why is the table too high? In 2026, 341 of the 465 quiet cases that missed are right if only the shoes count that paid an extra duty. So some shoes came in with nothing but the base duty: 9.3% of the worth in those cases. The records don't say why. In 2025 that explains only 93 of 305. What is behind the others is not known.

Most of these misses are small. Within 1 point are 83.7% of the quiet cases in 2025 and 79.6% in 2026, and within 2 points 91.0% and 92.5%.

## Test 2: factory prices that customs made public

Not run yet.

## Test 3: what shoe companies say tariffs cost them

Not run yet.

## Looked at before the rules were written, so not a test

- **The chain against US national accounts of 2017:** landed 35.5%, wholesale 19.7%, retail 43.3% of what people paid, sales tax included. The model has 31.9%, 23.6% and 44.4% of what is paid before tax.
- **Shoe prices in shops.** The official index moved -0.1% from November 2024 to November 2025, and +3.6% in the year after. The model has no clock, but it expects dearer shoes after a tariff like that of 2025. In the first year that didn't happen.
- **Import prices of shoes** dipped 1.4% in spring 2025, were back by July, and rose 1.7% over the first of those years. That fits a factory that takes on little of the tariff.
