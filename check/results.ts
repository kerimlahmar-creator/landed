// Writes docs/RESULTS.md from the numbers in tests/results, misses first, so that nobody can round them up.
//   node check/results.ts           writes the file
//   node check/results.ts --check   fails if the file doesn't match the numbers
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { MARKS, type score } from "./customs.ts";

type Customs = ReturnType<typeof score>;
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
function money(x: number): string {
  if (x >= 1e9) return `$${(x / 1e9).toFixed(2)} billion`;
  return x >= 1e6 ? `$${(x / 1e6).toFixed(1)} million` : `$${count(Math.round(x))}`;
}
function table(head: string[], rows: (string | number)[][]): string {
  const line = (cells: (string | number)[]) => `| ${cells.join(" | ")} |`;
  return [line(head), `|${head.map((_, i) => (i ? "---:" : "---")).join("|")}|`, ...rows.map(line)].join("\n");
}
const reached = (yes: boolean) => (yes ? "yes" : "**no**");

function customs(r: Customs): { wrong: string[]; text: string } {
  const { got, marks, cases, left_out } = r;
  const off = r.misses.reduce((n, m) => n + m.months, 0), gain = 1 - got.middle / got.rival;
  const wrong: string[] = [];
  if (!marks.quiet) wrong.push(`**Test 1 missed.** Only ${pct(got.quiet_share)} of the quiet cases are within half a point. 90% were needed.`);
  if (!marks.moving) wrong.push(`**Test 1 missed.** When rates were moving, the middle miss is ${points(got.middle)} points. At most 2 were allowed.`);
  if (!marks.rival) wrong.push(`**Test 1 missed.** When rates were moving, counting the days at sea ${gain > 0 ? `took only ${pct(gain, 0)} off` : "didn't shrink"} the miss of the simple rival. A quarter was needed.`);
  const top = r.misses.slice(0, 3).map((m) => `${m.line} from ${COUNTRY[m.country!]} in ${m.year} (customs charged ${m.real.toFixed(1)}%, the table says ${m.table.toFixed(1)}%)`);
  if (off) wrong.push(`**In ${count(off)} of ${count(cases.quiet)} quiet cases** the table is off by more than half a point. The biggest by value: ${top.join("; ")}.`);
  const worst = [...r.by_month].sort((a, b) => b.middle - a.middle)[0];
  if (worst) wrong.push(`**The worst month is ${worst.month},** with a middle miss of ${points(worst.middle)} points.`);

  const text = [
    "## Test 1: what US customs really charged",
    "Does the tariff table give the rate that shoes really paid? One line in one country in one month is a case. In a quiet case, every day of the month has the same rate. In a moving one, it depends on the day a ship came in and the day it was loaded.",
    `**${r.pass ? "Passed." : "Missed."}** ${count(cases.quiet + cases.moving + cases.moving_before)} cases from ${r.months[0]} to ${r.months[1]}, with shoes worth ${money(r.value)}.`,
    table(["Mark", "Needed", "Got", "Reached"], [
      ["Quiet cases within half a point", "at least 90%", pct(got.quiet_share), reached(marks.quiet)],
      ["Middle miss in moving cases since February 2025", "at most 2 points", `${points(got.middle)} points`, reached(marks.moving)],
      ["The same, against the rival", `at most ${points(MARKS.better * got.rival)} points`, `${points(got.middle)} points`, reached(marks.rival)],
    ]),
    `The rival is the rate printed in the law on the 15th of the month. Its middle miss is ${points(got.rival)} points. With invented ships, a perfect table missed by 1.1 points and the rival by 3.7.`,
    "### Country by country",
    table(["Country", "Quiet cases", "Within half a point", "Moving cases", "Middle miss", "The rival's"], r.by_country.map((c) => [COUNTRY[c.country]!, count(c.quiet.cases), c.quiet.cases ? pct(c.quiet.close) : "", count(c.moving.cases), points(c.moving.middle), points(c.moving.rival)])),
    "### Year by year",
    "The last two columns weren't judged. They show whether the misses cancel out in dollars.",
    table(["Year", "Quiet cases", "Within half a point", "Worth of the shoes", "Tariff charged", "Tariff by the table"], r.by_year.map((y) => [y.year, count(y.quiet.cases), y.quiet.cases ? pct(y.quiet.close) : "", money(y.value), money(y.charged), money(y.table)])),
    "### Month by month, while rates were moving",
    "The last column is above zero when customs charged more than the table expects.",
    table(["Month", "Cases", "Middle miss", "The rival's", "Customs above the table"], r.by_month.map((m) => [m.month, count(m.cases), points(m.middle), points(m.rival), points(m.lean)])),
    "### Quiet cases that missed",
    r.misses.length ? `The ${Math.min(20, r.misses.length)} biggest by value, out of ${count(r.misses.length)}. All of them are in \`tests/results/customs.json\`.` : "None.",
  ];
  if (r.misses.length)
    text.push(table(["Tariff line", "Country", "Year", "Months", "Worth", "Charged", "By the table"], r.misses.slice(0, 20).map((m) => [m.line!, COUNTRY[m.country!]!, m.year!, m.months, money(m.value), `${m.real.toFixed(1)}%`, `${m.table.toFixed(1)}%`])));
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
  return { wrong, text: text.join("\n\n") };
}

const one = load<Customs>("customs");
const first = one ? customs(one) : { wrong: [], text: "## Test 1: what US customs really charged\n\nNot run yet." };
const page = [
  "# How it did",
  "Written by `check/results.ts` from the numbers in `tests/results`. Nobody edits this file by hand. What counts as a pass was fixed in [the rules](SPEC.md#5-how-it-is-judged) before anyone opened a result.",
  "## What it got wrong",
  first.wrong.length ? first.wrong.map((w) => `- ${w}`).join("\n") : "Nothing yet, because no test has been run.",
  first.text,
  "## Test 2: factory prices that customs made public\n\nNot run yet.",
  "## Test 3: what shoe companies say tariffs cost them\n\nNot run yet.",
  "## Looked at before the rules were written, so not a test",
  [
    "- **The chain against US national accounts of 2017:** landed 35.5%, wholesale 19.7%, retail 43.3% of what people paid, sales tax included. The model has 31.9%, 23.6% and 44.4% of what is paid before tax.",
    "- **Shoe prices in shops.** The official index moved -0.1% from November 2024 to November 2025, and +3.6% in the year after. The model has no clock, but it expects dearer shoes after a tariff like that of 2025. In the first year that didn't happen.",
    "- **Import prices of shoes** dipped 1.4% in spring 2025, were back by July, and rose 1.7% over the first of those years. That fits a factory that takes on little of the tariff.",
  ].join("\n"),
].join("\n\n") + "\n";

if (process.argv.includes("--check")) {
  if (!existsSync(OUT) || readFileSync(OUT, "utf8") !== page) {
    console.error("docs/RESULTS.md doesn't match the numbers. Run: node check/results.ts");
    process.exit(1);
  }
  console.log("docs/RESULTS.md matches the numbers.");
} else {
  writeFileSync(OUT, page);
  console.log(`Wrote ${OUT}`);
}
