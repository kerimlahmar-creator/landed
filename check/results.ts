// Writes docs/RESULTS.md from the numbers in tests/results, misses first, so that nobody can round them up.
//   node check/results.ts           writes the file
//   node check/results.ts --check   works out every result again from the records, and fails if one of them, or this file, doesn't match
import { execFile } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import duties from "../data/duties.json" with { type: "json" };
import { MARKS as BILL, type score as scoreCompanies } from "./companies.ts";
import { RESULTS } from "./again.ts";
import type { After } from "./customs-after.ts";
import { MARKS, read, score } from "./customs.ts";
import { brandOf } from "./names.ts";
import { asTheTable, ships } from "./invented.ts";
import type { CompaniesAfter } from "./companies-after.ts";
import type { PricesAfter } from "./prices-after.ts";
import { MARKS as SHARE, MODEL, RIVAL, type score as scorePrices, type Shoe } from "./prices.ts";
import { problems } from "./records.ts";
import { answer, START } from "../src/model/model.ts";

type Customs = ReturnType<typeof score>;
type Prices = ReturnType<typeof scorePrices>;
type Companies = ReturnType<typeof scoreCompanies>;
const root = process.env.LANDED_ROOT ?? join(import.meta.dirname, "..");
const OUT = join(root, "docs/RESULTS.md");
function load<T>(name: string): T | null {
  const file = join(root, `tests/results/${name}.json`);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : null;
}

const COUNTRY: Record<string, string> = { VNM: "Vietnam", CHN: "China", IDN: "Indonesia", KHM: "Cambodia", IND: "India", BGD: "Bangladesh", ITA: "Italy" };
const pct = (x: number, digits = 1) => `${(100 * x).toFixed(digits)}%`;
const points = (x: number | null) => (x === null || Number.isNaN(x) ? "" : x.toFixed(2));
const count = (n: number) => n.toLocaleString("en-US");
function money(x: number, currency = "USD"): string {
  const sign = currency === "USD" ? "$" : currency === "EUR" ? "€" : `${currency} `;
  if (x >= 1e9) return `${sign}${(x / 1e9).toFixed(2)} billion`;
  return x >= 1e6 ? `${sign}${(x / 1e6).toFixed(1)} million` : `${sign}${count(Math.round(x))}`;
}
function table(head: string[], rows: (string | number)[][]): string {
  const line = (cells: (string | number)[]) => `| ${cells.join(" | ")} |`;
  return [line(head), `|${head.map((_, i) => (i ? "---:" : "---")).join("|")}|`, ...rows.map(line)].join("\n");
}
const reached = (yes: boolean) => (yes ? "yes" : "**no**");

/** What a right table would score. Worked out here each time, from the same invented ships that try the check itself. */
const perfect = score(ships(asTheTable)).got;

function customs(r: Customs, after: After | null): { wrong: string[]; text: string } {
  const { got, marks, cases, left_out } = r;
  const off = r.misses.reduce((n, m) => n + m.months, 0), gain = 1 - got.middle / got.rival;
  const wrong: string[] = [], year = (y: string) => r.by_year.find((x) => x.year === y)!;
  if (!marks.quiet) wrong.push(`**Test 1 missed.** Only ${pct(got.quiet_share)} of the quiet cases are within half a point. 90% were needed.`);
  if (!marks.moving) wrong.push(`**Test 1 missed.** When rates were moving, the middle miss is ${points(got.middle)} points. At most 2 were allowed.`);
  if (!marks.rival) wrong.push(`**Test 1 missed.** When rates were moving, counting the days at sea ${gain > 0 ? `took only ${pct(gain, 0)} off` : "didn't shrink"} the miss of the simple rival. A quarter was needed.`);
  const weak = r.by_year.filter((y) => y.quiet.cases && y.quiet.close < MARKS.quiet_share);
  if (weak.length) wrong.push(`**The tariff table is worst in the years that matter most.** ${weak.map((y) => `In ${y.year}, only ${pct(y.quiet.close)} of the quiet cases are within half a point.`).join(" ")} The ${pct(got.quiet_share)} for all years together comes from the calm ones.`);
  if (after) wrong.push(`**When it is off, it is nearly always too high:** in ${count(after.all.table_too_high)} of ${count(after.all.off)} quiet cases. In 2026 the records hold ${pct(1 - year("2026").charged / year("2026").table)} less duty than the table expects.`);
  if (after) {
    const { without_extra: free, with_extra: due } = after;
    wrong.push(`**Most of the ${pct(got.quiet_share)} is the easy part.** In ${count(free.cases)} of the quiet cases no extra duty is due, so the rate is just the one in the law, and there ${pct(free.close)} are within half a point. In the ${count(due.cases)} with an extra duty it is ${pct(due.close)}, and by value ${pct(due.close_by_value)} of ${money(due.value)}. Before 2025, when only ${due.before_2025.countries.map((c) => COUNTRY[c]).join(" and ")} had one, it was ${pct(due.before_2025.close)}. Since then it is ${pct(due.since_2025.close)}.`);
  }
  if (after?.this_shoe.missed) {
    const { this_shoe: s, by_value } = after, newest = Object.keys(by_value.by_year).at(-1)!;
    wrong.push(`**The shoe that the site opens with is one of the misses.** It is line ${s.line} from ${COUNTRY[s.country]}. In ${s.missed === s.months ? `all ${s.months}` : `${s.missed} of ${s.months}`} quiet months since October 2025 the table was ${s.least.toFixed(1)} to ${s.most.toFixed(1)} points too high for it. In the ${s.before.months} quiet months before February 2025 it missed ${s.before.missed} times.`);
    wrong.push(`**Counted in dollars, the table does worse.** The test counts each case once, however many shoes came in. By value, ${pct(by_value.all)} are within half a point and not ${pct(got.quiet_share)}, and in ${newest} it is ${pct(by_value.by_year[newest]!)} and not ${pct(year(newest).quiet.close)}.`);
  }
  const top = r.misses.slice(0, 3).map((m) => `${m.line} from ${COUNTRY[m.country!]} in ${m.year} (the records say ${m.real.toFixed(1)}%, the table ${m.table.toFixed(1)}%)`);
  if (off) wrong.push(`**In ${count(off)} of ${count(cases.quiet)} quiet cases** the table is off by more than half a point. The biggest by value: ${top.join("; ")}.`);
  const worst = [...r.by_month].sort((a, b) => b.middle - a.middle)[0];
  if (worst) wrong.push(`**The worst month is ${worst.month},** with a middle miss of ${points(worst.middle)} points.`);

  const text = [
    "## Test 1: what customs records show",
    "Does the tariff table give the rate in the import records? One line in one country in one month is a case. In a quiet case, every day of the month has the same rate. In a moving one, it depends on the day a ship came in and the day it was loaded. The records hold the duty as it was worked out from the import papers. What was paid in the end, after corrections and refunds, isn't in them.",
    `**${r.pass ? "Passed, for all years together." : "Missed."}** ${count(cases.quiet + cases.moving + cases.moving_before)} cases from ${r.months[0]} to ${r.months[1]}, with shoes worth ${money(r.value)}. From October 2018 to December 2020, ${duties.cut_by_congress.lines.length} of the ${duties.lines.length} lines are left out, the one that the site opens with among them, because Congress had cut the duty on some of the shoes in them.`,
    table(["Mark", "Needed", "Got", "Reached"], [
      ["Quiet cases within half a point", "at least 90%", pct(got.quiet_share), reached(marks.quiet)],
      ["Middle miss in moving cases since February 2025", "at most 2 points", `${points(got.middle)} points`, reached(marks.moving)],
      ["The same, against the rival", `at most ${points(MARKS.better * got.rival)} points`, `${points(got.middle)} points`, reached(marks.rival)],
    ]),
    `The rival is the rate printed in the law on the 15th of the month. Its middle miss is ${points(got.rival)} points. Nobody can hit the moving cases exactly, because the records don't say on which day a ship came in. With invented ships, a perfect table misses by ${points(perfect.middle)} points and the rival by ${points(perfect.rival)}.`,
    "### Country by country",
    table(["Country", "Quiet cases", "Within half a point", "Moving cases", "Middle miss", "The rival's"], r.by_country.map((c) => [COUNTRY[c.country]!, count(c.quiet.cases), c.quiet.cases ? pct(c.quiet.close) : "", count(c.moving.cases), points(c.moving.middle), points(c.moving.rival)])),
    "### Year by year",
    "The last two columns weren't judged. They show whether the misses cancel out in dollars.",
    table(["Year", "Quiet cases", "Within half a point", "Worth of the shoes", "Duty in the records", "Duty by the table"], r.by_year.map((y) => [y.year, count(y.quiet.cases), y.quiet.cases ? pct(y.quiet.close) : "", money(y.value), money(y.charged), money(y.table)])),
    "### Month by month, while rates were moving",
    "The last column is above zero when the records hold more duty than the table expects.",
    table(["Month", "Cases", "Middle miss", "The rival's", "Records above the table"], r.by_month.map((m) => [m.month, count(m.cases), points(m.middle), points(m.rival), points(m.lean)])),
    "### Quiet cases that missed",
    r.misses.length ? `The ${Math.min(20, r.misses.length)} biggest by value, out of ${count(r.misses.length)}. All of them are in \`tests/results/customs.json\`.` : "None.",
  ];
  if (r.misses.length)
    text.push(table(["Tariff line", "Country", "Year", "Months", "Worth", "In the records", "By the table"], r.misses.slice(0, 20).map((m) => [m.line!, COUNTRY[m.country!]!, m.year!, m.months, money(m.value), `${m.real.toFixed(1)}%`, `${m.table.toFixed(1)}%`])));
  text.push(
    "### Left out, as decided before",
    table(["What", "Cases or rows", "Worth"], [
      ["Rows for which the records work out no duty (codes 70 and 79)", count(left_out.no_duty.cases), money(left_out.no_duty.value)],
      ["Cases worth less than $100,000", count(left_out.small.cases), money(left_out.small.value)],
      ["Lines with a duty in cents, where the records hold back some pairs", count(left_out.held_back.cases), money(left_out.held_back.value)],
      ["The 24 lines that Congress cut in part, October 2018 to December 2020", count(r.by_congress.cases), money(r.by_congress.value)],
    ]),
  );
  if (r.by_congress.cases) text.push(`Of those last cases, ${pct(r.by_congress.close)} are within half a point. Their middle miss is ${points(r.by_congress.middle)} points.`);
  if (after) {
    const { y2025: a, y2026: b } = after;
    text.push(
      "### Looked at afterwards, so not a test",
      `Why is the table too high? In 2026, ${count(b.right_for_extra)} of the ${count(b.off)} quiet cases that missed are right if only the shoes count that came in with an extra duty. So for some shoes only the base duty was worked out: ${pct(b.base_only_worth)} of the worth in those cases. The records don't say why. In 2025 that explains only ${count(a.right_for_extra)} of ${count(a.off)}. What is behind the others is not known.`,
      `Most of these misses are small. Within 1 point are ${pct(a.within_1)} of the quiet cases in 2025 and ${pct(b.within_1)} in 2026, and within 2 points ${pct(a.within_2)} and ${pct(b.within_2)}.`,
    );
  }
  return { wrong, text: text.join("\n\n") };
}

const usd = (x: number) => `$${x.toFixed(2)}`;
const VERDICT = { passed: "Passed.", missed: "Missed.", "can't tell": "Can't tell." } as const;
const verdict = (v: string) => `**${VERDICT[v as keyof typeof VERDICT]}**`;

/** The first point of the rules at which a shoe fell out, in words. */
const POINTS: Record<string, string> = {
  1: "Two prices for one style", 2: "On a tariff line that isn't one for sneakers",
  3: "Not for adults, no laces, or open at the toe or heel, or the ruling doesn't say", 4: "A boot, slipper, sandal, safety shoe, or a shoe with cleats",
};
const inWords = (why: string) => (/^\d: /.test(why) ? POINTS[why[0]!]! : /^(replaced|modified) by/.test(why) ? "A newer ruling takes its place" : why[0]!.toUpperCase() + why.slice(1));

function prices(r: Prices, after: PricesAfter | null): { wrong: string[]; text: string } {
  const { all } = r, wrong: string[] = [], range = `${pct(SHARE.low, 0)} to ${pct(SHARE.high)}`;
  if (r.verdict === "missed") wrong.push(`**Test 2 missed.** The factory gets ${pct(all.middle)} of the list price in the middle of ${all.shoes} real shoes. The rules allow ${range}.`);
  if (r.verdict === "can't tell") wrong.push(`**Test 2 can't tell.** Only ${all.shoes} shoes count, and ${SHARE.fewest} were needed.`);
  if (after && after.without_outsider.verdict !== r.verdict) {
    wrong.push(`**Test 2 passed only just.** ${after.outsider.shoes} of its ${all.shoes} shoes, all ${after.outsider.brands.join(" and ")}, were to come [from Dubai](https://rulings.cbp.gov/ruling/${after.outsider.ruling}), for a company that isn't ${after.outsider.brands.join(" or ")}. It paid more than half the list price, which looks like a wholesale price and not what a factory gets. The rules didn't foresee that, so they count. Without them the factory gets ${pct(after.without_outsider.middle)} in the middle, and the test would have missed.`);
    const { middle_range: m } = after;
    wrong.push(`**${all.shoes} shoes are few for test 2.** If they were drawn at random from all shoes, the true middle would lie between ${pct(m.low)} and ${pct(m.high)} ${Math.round(10 * m.sure)} times in 10. Those are number ${m.ranks[0]} and number ${m.ranks[1]} of the ${all.shoes}.${m.low < SHARE.low && MODEL <= m.high ? ` So the true middle could be the model's ${pct(MODEL)}, and it could also be under the ${pct(SHARE.low, 0)} that was needed.` : ""}`);
    if (after.without_climbing.verdict !== r.verdict) wrong.push(`**Test 2 also hangs on climbing shoes.** ${after.climbing.shoes} of its shoes, the ${new Intl.ListFormat("en-GB").format(after.climbing.styles)} by ${after.climbing.brands.map(brandOf).join(" and ")}, are made for rock climbing, and aren't what most people would call a sneaker. The rules let them in. Without them the middle is ${pct(after.without_climbing.middle)}, and without them and the ${after.outsider.brands.join(" and ")} shoes ${pct(after.without_both.middle)}. Both would have been a miss.`);
  }
  if (after) {
    const { doubts: d } = after, named = (id: string) => r.shoes.find((s) => s.id === id)!, moved = [...new Set(d.moved.map((id) => named(id).brand))];
    wrong.push(`**Some list prices in test 2 are best guesses.** For ${d.ids.length} of the ${all.shoes} shoes, the note beside the price says that it may be for another version or another year. Without them the middle is ${pct(d.without_doubtful.middle)}. For one of them, ${named(d.reported.id).style.replace(/^\S+ /, "")} by ${named(d.reported.id).brand}, a price of ${usd(d.reported.price)} was reported too, on a page that nobody could open. With that, the middle is ${pct(d.with_reported.middle)}. And ${d.moved.length} shoes by ${moved.join(" and ")} count only because a second look found that other shops sell them too. Without them it is ${pct(d.without_moved.middle)}, and with both changes ${pct(d.with_both.middle)}, ${d.with_both.verdict === "missed" ? "a miss" : "still enough"}.`);
  }
  if (after) wrong.push(`**A lot hangs on single brands in test 2.** With any one of the ${after.one_brand_left_out.brands} brands left out, the middle lies between ${pct(after.one_brand_left_out.lowest)} and ${pct(after.one_brand_left_out.highest)}. Without ${after.one_brand_left_out.missed_without.map(brandOf).join(", or without ")}, the test would have missed. Without any one of the other ${after.one_brand_left_out.brands - after.one_brand_left_out.missed_without.length}, it still passes.`);
  if (r.verdict === "passed" && all.middle < MODEL) wrong.push(`**The factory's part in the model is probably a little too high.** The model says ${pct(MODEL)}, and the middle of the real shoes is ${pct(all.middle)}. If each brand counts once, it is ${pct(r.each_brand_once.middle)}. The model stays as it is, because its numbers were fixed before the test.`);
  if (all.shoes) wrong.push(`**Single shoes are far from the middle.** Only ${all.inside} of ${all.shoes} lie in the range that the model shows. The factory's part goes from ${pct(all.lowest)} to ${pct(all.highest)}.`);
  if (all.shoes && r.closer === "rival") wrong.push(`**The rival is closer.** A well-known breakdown says ${pct(RIVAL, 0)}, the model says ${pct(MODEL)}, and the middle of the real shoes is ${pct(all.middle)}.`);
  const rows = (list: Shoe[]) => table(["Shoe", "Ruling", "Year", "Factory price", "List price", "Factory's part"], list.map((s) => [`${brandOf(s.brand)} ${s.style}`, `[${s.ruling}](https://rulings.cbp.gov/ruling/${s.ruling})`, s.year, usd(s.fob), s.url ? `[${usd(s.price)}](${s.url})` : usd(s.price), pct(s.share)]));
  const why = new Map<string, number>();
  for (const l of r.left_out) why.set(inWords(l.why), (why.get(inWords(l.why)) ?? 0) + 1);
  const text = [
    "## Test 2: factory prices that customs made public",
    "Does the factory get 20% to 27% of the list price? Some customs rulings print a shoe's factory price. One AI agent took those out of the rulings. Others looked for the list prices without knowing them. One more went through all the links, put some prices right, and dropped those that it couldn't confirm anywhere. A few that stayed are best guesses. The notes in `tests/list-prices.csv` say which. The records name the company that asked customs. For four shoes that is HMH, which only distributed them, so they stand here under their brand, Butora.",
    all.shoes ? `${verdict(r.verdict)} In the middle of ${all.shoes} shoes, the factory gets ${pct(all.middle)} of the list price. The rules allow ${range}, from at least ${SHARE.fewest} shoes.` : `${verdict(r.verdict)} No shoe counts, and ${SHARE.fewest} were needed.`,
  ];
  if (all.shoes) text.push(
    `Half of the shoes lie between ${pct(all.quarter)} and ${pct(all.three_quarters)}. The model says ${pct(MODEL)}, the best-known breakdown ${pct(RIVAL, 0)}, and the ${r.closer === "model" ? "model" : "breakdown"} is closer. If each of the ${r.each_brand_once.brands} brands counts once, the middle is ${pct(r.each_brand_once.middle)}.`,
    ...(after ? [`${after.price_years.within_one} of the list prices are from the ruling's year or one year off, ${after.price_years.further} are further off, and ${after.price_years.unknown} has no year. For ${why.get("No list price found")} more shoes that fit the rules, nobody found a US list price, so the test leans towards brands whose old prices are still on the web.`] : []),
    rows(r.shoes),
  );
  if (r.one_seller.length) text.push(
    "### Shown apart: only one company earns on these",
    `Shoes that only the brand itself or one store chain sells. There is one margin instead of two, so the factory should get a bigger part. In the middle it gets ${pct(r.one_seller_chain.middle)}.`,
    rows(r.one_seller),
  );
  text.push("### Left out", "Each shoe is counted at the first point where it fell out.", table(["Why", "Shoes"], [...why].sort((a, b) => b[1] - a[1]).map(([w, n]) => [w, n])));
  return { wrong, text: text.join("\n\n") };
}

function companies(r: Companies, after: CompaniesAfter | null): { wrong: string[]; text: string } {
  const wrong: string[] = [], counted = r.companies.filter((c) => c.counted), ratio = (x: number) => x.toFixed(2);
  if (r.verdict === "missed") wrong.push(`**Test 3 missed.** Only ${r.hits} of ${r.counted} bills lie between two thirds and one and a half times what the company says itself, and two thirds of them had to. The middle one is ${ratio(r.middle)} times the company's figure. So this model is no good for the bill of a whole company.`);
  if (r.verdict === "missed" && after) {
    const { other_readings: others, days_of_stock: stock } = after, hits = others.map((o) => o.hits);
    if (others.every((o) => o.verdict === "missed")) wrong.push(`**Test 3 doesn't miss because of one choice.** The rules left some points open. Read ${others.length} other ways, it still misses, with ${Math.min(...hits)} to ${Math.max(...hits)} hits.`);
    if (stock.least_of_the_too_low > stock.most_of_the_too_high) wrong.push(`**The model may get the timing wrong.** The bills of ${new Intl.ListFormat("en-GB").format(after.too_low)} are too low, and these are the companies whose stock lasts longest, ${stock.least_of_the_too_low} days or more. The rules take it that every shoe was brought in that long before it was sold. But that is a guess made after the test, and bills that are too high begin at ${stock.most_of_the_too_high} days. Why the other ${after.too_high.length} are too high, this test can't say.`);
  }
  if (r.verdict === "can't tell") wrong.push(`**Test 3 can't tell.** Only ${r.counted} companies count, and ${BILL.fewest} were needed.`);
  const far = [...counted].sort((a, b) => Math.abs(Math.log(b.ratio)) - Math.abs(Math.log(a.ratio)))[0];
  if (far) wrong.push(`**The bill that is furthest off:** ${far.company}. The model says ${money(far.bill, far.currency)}, the company ${money(far.said, far.currency)}.`);
  const text = [
    "## Test 3: what shoe companies say tariffs cost them",
    "Do the split and the tariff table together give the right size of the bill for a whole company? The model's bills were worked out from yearly reports and the tariff table, and committed, before anyone who worked on them had seen the companies' own figures. Another AI agent had collected those and kept them apart.",
    counted.length ? `${verdict(r.verdict)} ${r.hits} of ${r.counted} bills lie between two thirds and one and a half times the company's own figure (two thirds of them were needed). The middle one is ${ratio(r.middle)} times it (${BILL.middle[0]} to ${BILL.middle[1]} was needed).` : `${verdict(r.verdict)} No company counts, and ${BILL.fewest} were needed.`,
    "This test counts for less than the other two. The AI that wrote the rules may have seen some of these figures in training. Nike's was partly known, so it is shown and doesn't count.",
  ];
  if (r.companies.length) text.push(
    table(["Company", "Period", "New duties", "The model's bill", "The company says", "Model / company", "Hit"], r.companies.map((c) => [c.counted ? c.company : `${c.company} (doesn't count)`, c.period, `${c.extra.toFixed(1)}%`, money(c.bill, c.currency), c.unit === "points" ? `[${money(c.said, c.currency)}](${c.url}), ${c.figure} points of margin` : `[${money(c.said, c.currency)}](${c.url})`, ratio(c.ratio), c.hit ? "yes" : "**no**"])),
    `The rival is a common mistake: the extra duty times the US sales. It hits ${r.rival.hits} of ${r.counted}, and its middle bill is ${ratio(r.rival.middle)} times the company's figure.`,
    `Sales are those in ${[...new Set(r.companies.map((c) => c.covers))].map((w) => `${w === "US" ? "the US" : w} (${r.companies.filter((c) => c.covers === w).map((c) => c.company).join(", ")})`).join("; ")}. ${r.companies.some((c) => !c.own_countries) ? `No shares by country in the yearly report, so US shoe imports of 2024 stand in: ${r.companies.filter((c) => !c.own_countries).map((c) => c.company).join(", ")}.` : ""}`.trim(),
  );
  if (r.companies.length) text.push(
    "### How the rules were read, settled before the figures were opened",
    [
      "- **Genesco** runs shops that mostly sell other companies' brands, and its figure covers only the brands it imports itself. The rules say the company's US sales, so all of them count here, although that makes the bill too big. The row with only its own brands stands beside it and doesn't count.",
      "- **Weyco's and Genesco's** figures are what they paid at customs, not what had reached their cost of sales by then.",
      "- **Deckers' and ASICS's** figures are forecasts that they made shortly before the end of the year in question. Neither has given the final amount in so many words.",
      "- **Crocs and Steve Madden** give a number for only part of what they buy: 52% (Vietnam and China) and 77% (China). Those parts are scaled up to 100%, so Steve Madden counts as all China, which makes its bill bigger.",
      "- **Birkenstock's** stock lasts 307 days, so by the rules nothing that it sold in its year had paid a new duty yet, and the bill is zero. That was clear before its figure was opened: it could only miss.",
      "- **Shoes made in Germany or Portugal** take Italy's rates, because the whole EU has one tariff deal. A company's countries that aren't in the tariff table are left out, and the others are scaled up to 100%.",
    ].join("\n"),
  );
  if (r.companies.length) text.push(
    "### Figures that aren't in the source word for word",
    "Three were worked out from what the company says, so a search for the number finds nothing.",
    [
      "- **Wolverine World Wide, $10.0 million.** Its call says that tariffs will cost about $60 million in 2026, and that this is $50 million more than in 2025.",
      "- **Genesco, $16.0 million.** Its call says that it expects $23 to $25 million back, and that about two thirds of that is for the year before.",
      "- **ASICS, $13.3 million.** Its report says 2.0 billion yen.",
      "- **Crocs, Birkenstock, On and Nike** give points of margin. The table shows them, and what they come to in money on the sales of that period.",
    ].join("\n"),
  );
  if (after) text.push(
    "### Read another way",
    "Worked out after the test, so it doesn't count. Each row changes one of the choices above.",
    table(["Reading", "Hits", "Middle", "Verdict"], after.other_readings.map((o) => [o.reading, `${o.hits} of ${o.counted}`, ratio(o.middle), o.verdict])),
  );
  if (r.left_out.length) text.push("### Left out", table(["Company", "Why"], r.left_out.map((l) => [l.company, l.why])));
  return { wrong, text: text.join("\n\n") };
}

const one = load<Customs>("customs"), two = load<Prices>("prices"), three = load<Companies>("companies"), twoAfter = load<PricesAfter>("prices-after");
const first = one ? customs(one, load<After>("customs-after")) : { wrong: [], text: "## Test 1: what customs records show\n\nNot run yet." };
const second = two ? prices(two, twoAfter) : { wrong: [], text: "## Test 2: factory prices that customs made public\n\nNot run yet." };
const third = three ? companies(three, load<CompaniesAfter>("companies-after")) : { wrong: [], text: "## Test 3: what shoe companies say tariffs cost them\n\nNot run yet." };
// A test that missed or can't tell comes first, then one that passed only just, then what all three have in common.
const rank = (w: string) => [/^\*\*Test \d (missed|can't tell)/, /^\*\*(Test 3|The model may get the timing)/, /^\*\*Test \d/, /^\*\*(The tariff in dollars|None of the three)/].findIndex((r) => r.test(w)) >>> 0;
const lean: string[] = [], last = one?.by_year.at(-1);
const NATION = { landed: 0.355, model: 0.319 }; // the last section of this page: what shoes had cost once they were through customs, as a share of what people paid
if (last && two && twoAfter && three && last.charged < last.table && two.all.middle < MODEL && three.middle > 1) {
  const { middle_range: m } = twoAfter, times = (factory: number) => (last.charged / last.table) * (factory / MODEL) - 1, change = (x: number) => `${Math.abs(Math.round(100 * x))}% ${x < 0 ? "smaller" : "bigger"}`;
  lean.push(
  `**The tariff in dollars on the site is probably a little too high.** The customs records show that clearly: for ${last.year} they hold ${pct(1 - last.charged / last.table)} less duty than the table expects. The other two tests lean the same way, but that can be chance. In the middle, real factories get ${pct(two.all.middle)} of the list price and not ${pct(MODEL)}, but the true middle could be anything from ${pct(m.low)} to ${pct(m.high)}. And the middle bill of ${three.counted} companies is ${three.middle.toFixed(2)} times their own figure. Put together, tests 1 and 2 allow for a tariff from ${change(times(m.low))} to ${change(times(m.high))}. One thing points the other way: in the US national accounts of 2017, shoes had cost ${pct(NATION.landed)} of the shoppers' price once they were through customs, and in the model it is ${pct(NATION.model)}.`,
  "**None of the three looks at who pays.** That the factory pays 5% of the rise and shoppers 70% of the rest is an assumption. The nearest thing to a check is the official price index for shoes, at the end of this page.",
);
}
/** What the model expects of the price tag for the tariff of October 2025. */
const autumn = answer({ ...START, after: { ...START.after, tariff: "2025-10" } }).after.list / START.price - 1;
const wrong = [...lean, ...[first, second, third].flatMap((t) => t.wrong)].sort((a, b) => rank(a) - rank(b));
const page = [
  "# How it did",
  "Written by `check/results.ts` from the numbers in `tests/results`. Nobody edits this file by hand. What counts as a pass was fixed in [the rules](SPEC.md#5-how-it-is-judged) before anyone opened a result.",
  "## What it got wrong",
  wrong.length ? wrong.map((w) => `- ${w}`).join("\n") : "Nothing yet, because no test has been run.",
  first.text,
  second.text,
  third.text,
  "## Looked at before the rules were written, so not a test",
  [
    `- **The chain against US national accounts of 2017:** landed ${pct(NATION.landed)}, wholesale 19.7%, retail 43.3% of what people paid, sales tax included. The model has ${pct(NATION.model)}, 23.6% and 44.4% of what is paid before tax.`,
    `- **Shoe prices in shops,** by [the official index](https://fred.stlouisfed.org/series/CUUR0000SEAE). From July to December 2025, shoes cost 0.9% more on average than a year before. October is missing, because no prices were collected from October 1 to November 12. From July to November 2026 they cost 3.5% more than in 2025. The model has no clock. For the tariff of October 2025 it expects a list price that is ${pct(autumn)} higher. So in the first months, prices in shops rose by less than that.`,
    "- **Import prices of shoes** dipped 1.4% in spring 2025, were back by July, and rose 1.7% over the first of those years. That fits a factory that takes on little of the tariff.",
  ].join("\n"),
].join("\n\n") + "\n";

const csv = readFileSync(join(root, "tests/imports.csv"), "utf8"), broken = problems(csv, read(csv));
if (broken.length) {
  console.error(`tests/imports.csv isn't whole, so nothing here can be trusted. ${broken.length} problems, such as:\n  ${broken.slice(0, 5).join("\n  ")}`);
  process.exit(1);
}
if (process.argv.includes("--check")) {
  // Every result once more from the records, side by side, because the first test alone takes some seconds.
  const run = promisify(execFile), wrongFiles: string[] = [];
  await Promise.all(Object.keys(RESULTS).map(async (name) => {
    const { stdout } = await run(process.execPath, [join(import.meta.dirname, "again.ts"), name], { maxBuffer: 1e8 }), file = join(root, `tests/results/${name}.json`);
    if (!existsSync(file) || readFileSync(file, "utf8") !== stdout) wrongFiles.push(`tests/results/${name}.json isn't what the records give. Run: node check/${name}.ts`);
  }));
  if (!existsSync(OUT) || readFileSync(OUT, "utf8") !== page) wrongFiles.push("docs/RESULTS.md doesn't match the results. Run: node check/results.ts");
  if (wrongFiles.length) { console.error(wrongFiles.join("\n")); process.exit(1); }
  console.log(`All ${Object.keys(RESULTS).length} results come out the same again, and docs/RESULTS.md matches them.`);
} else {
  writeFileSync(OUT, page);
  console.log(`Wrote ${OUT}`);
}
