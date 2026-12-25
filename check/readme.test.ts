// What README.md says has to be what the model and the tests say.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { test } from "node:test";
import { BOXES, cents, usd } from "../src/page/boxes.ts";
import costs from "../data/costs.json" with { type: "json" };
import { money } from "../src/page/money.ts";
import { OPENS } from "../src/page/state.ts";
import { MARKS as BILL } from "./companies.ts";
import { MARKS, MODEL } from "./prices.ts";

const root = join(import.meta.dirname, ".."), readme = readFileSync(join(root, "README.md"), "utf8");
const result = (name: string) => JSON.parse(readFileSync(join(root, `tests/results/${name}.json`), "utf8"));
const pct = (x: number) => `${(100 * x).toFixed(1)}%`;

test("the split in the README is the one the site opens with", () => {
  const { before, after } = money(OPENS).answer, [old, now] = [cents(before), cents(after)];
  const names: Record<string, string> = { discount: "Average discount, which nobody gets", tariff: "US tariff, with port fees" };
  BOXES.forEach(({ id, name }, i) => assert.ok(readme.includes(`| ${names[id] ?? name} | ${usd(old[i]!)} | ${usd(now[i]!)} |`), name));
  const sum = (list: number[]) => usd(list.reduce((a, b) => a + b, 0));
  assert.ok(readme.includes(`| **List price** | **${sum(old)}** | **${sum(now)}** |`));
  assert.ok(readme.includes(`| **What you pay** | **${sum(old.slice(0, -1))}** | **${sum(now.slice(0, -1))}** |`)); // the discount is the last one
  assert.equal(BOXES.at(-1)!.id, "discount");
  assert.ok(readme.includes(`the factory pays ${OPENS.factory}% of the rise and shoppers pay ${OPENS.shopper}% of the rest`));
  // where the two shares come from, and the one number for shoes
  const { factory_share, shopper_share } = costs.studies, budget = [factory_share, shopper_share].map((l) => (l as { who: string; share: number; url: string }[]).find((s) => s.who === "Congressional Budget Office")!);
  assert.deepEqual(budget.map((s) => 100 * s.share), [OPENS.factory, OPENS.shopper]); for (const s of budget) assert.ok(readme.includes(`[Congressional Budget Office](${s.url})`));
  const shoes = shopper_share.find((s) => s.about.startsWith("Shoes alone"))!; assert.ok(readme.includes(`only [a hint](${shoes.url}): ${100 * shoes.share}% by February 2026, worked out here from one row of a table. It is probably too low by now.`)); assert.match(shoes.about, /to February 2026/);
});

test("the README says what the tests found", () => {
  const customs = result("customs"), records = result("customs-after"), last = customs.by_year.at(-1), prices = result("prices"), after = result("prices-after"), bills = result("companies"), whole = (x: number) => `${Math.round(100 * x)}%`;
  const store = costs.studies.shopper_share.map((s) => s.share); assert.ok(readme.includes(`Studies of prices in shops go from ${Math.round(100 * Math.min(...store))}% to more than all of it`)); // the lowest one, and wine and washing machines
  assert.ok(after.doubts.ids.length > 0 && after.doubts.with_both.verdict === "missed" && readme.includes("some of the list prices are best guesses"));
  assert.deepEqual([customs.pass, prices.verdict, after.without_outsider.verdict, after.without_climbing.verdict, bills.verdict], [true, "passed", "missed", "missed", "missed"]);
  assert.deepEqual([after.outsider.shoes, after.climbing.shoes, after.outsider.brands], [3, 3, ["Adidas"]]); assert.equal(pct(after.without_outsider.middle), pct(after.without_climbing.middle));
  const { this_shoe: ours, by_value } = records, off = (middle: number) => (last.charged / last.table) * (middle / MODEL) - 1, { low, high } = after.middle_range; assert.equal(ours.missed, ours.months); assert.equal(last.year, "2026");
  assert.ok(last.charged < last.table && prices.all.middle < MODEL && bills.middle > 1); // all three lean the same way
  for (const said of [
    `Only ${bills.hits} of the ${bills.counted} bills came within about a third of the company's own figure, and ${Math.ceil(BILL.hits * bills.counted - 1e-9)} had to`,
    `In the middle of ${prices.all.shoes} real shoes, the factory got ${pct(prices.all.middle)} of the list price. The model says ${pct(MODEL)}, and ${100 * MARKS.low}% to ${pct(MARKS.high)} was a pass`,
    `Without either three, the middle is ${pct(after.without_outsider.middle)}, a miss`,
    `${whole(customs.got.quiet_share)} of the tariff table's rates are within half a point of the records, on $${Math.round(customs.value / 1e9)} billion worth of shoes in all. That is easy where no extra duty is due: there it is ${pct(records.without_extra.close)}, and with one it is ${pct(records.with_extra.close)}. In ${last.year}, it is only ${whole(last.quiet.close)}`,
    `By value it would be ${whole(by_value.all)}, and ${whole(by_value.by_year[last.year])} in ${last.year}`,
    `in all ${ours.months} steady months since October 2025, the table was ${ours.least.toFixed(1)} to ${ours.most.toFixed(1)} points too high for it`,
    `in ${last.year} they hold ${pct(1 - last.charged / last.table)} less duty than the table expects`,
    `${prices.all.shoes} shoes and ${["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][bills.counted]} companies are few`,
    `the last two tests allow for a tariff from ${whole(-off(low))} smaller to ${whole(off(high))} bigger`,
  ]) assert.ok(readme.includes(said), said);
});

test("the pictures in the README show what the tests found, and the site has one address", () => {
  const years = result("customs").by_year as { year: string; quiet: { close: number } }[], close = years.map((y) => Math.round(100 * y.quiet.close)), early = close.slice(0, -2), bills = result("companies"), ratios = bills.companies.map((c: { ratio: number }) => c.ratio) as number[];
  assert.deepEqual([years[0]!.year, years.at(-1)!.year], ["2017", "2026"]);
  assert.ok(readme.includes(`${Math.min(...early)}% to ${Math.max(...early)}% in 2017 to 2024, ${close.at(-2)}% in 2025 and ${close.at(-1)}% in 2026, and 90% was needed`));
  assert.ok(readme.includes(`It goes from ${Math.min(...ratios).toFixed(0)} to ${Math.max(...ratios).toFixed(2)}, and only two are close enough`)); assert.equal(bills.hits, 2);
  const page = readFileSync(join(root, "index.html"), "utf8"), address = page.match(/<link rel="canonical" href="([^"]+)"/)![1]!;
  assert.ok(readme.includes(`**[Open the site](${address})**`)); assert.ok(readme.includes(`[a silent film](${address}film/landed.mp4)`) && existsSync(join(root, "public/film/landed.mp4"))); assert.equal(page.match(/property="og:url" content="([^"]+)"/)![1], address); assert.ok(page.match(/property="og:image" content="([^"]+)"/)![1]!.startsWith(address));
});

test("the README and the site say how much code there is, and in which languages", () => {
  const languages: Record<string, string> = { ".ts": "TypeScript", ".py": "Python", ".mjs": "JavaScript", ".js": "JavaScript", ".css": "CSS", ".html": "HTML" }, lines: Record<string, number> = {};
  const files = ["index.html", "vite.config.ts", ...["src", "check", "scripts"].flatMap((folder) => readdirSync(join(root, folder), { recursive: true, encoding: "utf8" }).map((file) => join(folder, file)))];
  for (const file of files) { const name = languages[extname(file)]; if (name) lines[name] = (lines[name] ?? 0) + readFileSync(join(root, file), "utf8").split("\n").filter((line) => line.trim()).length; }
  const page = readFileSync(join(root, "index.html"), "utf8"), all = Object.values(lines).reduce((a, b) => a + b, 0), number = (text: string, pattern: RegExp) => Number(text.match(pattern)![1]!.replace(",", ""));
  const near = (said: number, counted: number) => assert.ok(Math.abs(said - counted) <= 0.03 * all, `says ${said}, and there are ${counted}`);
  for (const text of [readme, page]) near(number(text, /about (\d[\d,]*) lines/), all);
  for (const name of ["TypeScript", "Python", "JavaScript"]) near(number(readme, new RegExp(`(\\d[\\d,]*) in ${name}`)), lines[name]!);
  for (const name of Object.keys(lines)) assert.ok(readme.includes(name) && page.includes(name), name);
  assert.equal(number(readme, /first version took (\d+) commits/), number(page, /first version took (\d+) commits/));
});

test("every command in the README is there", () => {
  const { scripts } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  for (const [, name] of readme.matchAll(/npm (?:run )?(?!install)([a-z:]+)/g)) assert.ok(name! in scripts, name);
  for (const [, file] of readme.matchAll(/(check\/[a-z-]+\.\w+)/g)) assert.ok(existsSync(join(root, file!)), file);
  for (const name of ["customs", "prices", "companies"]) assert.ok(existsSync(join(root, `check/${name}-after.ts`)), name);
});

test("the version of the site and the Node.js that it needs are the same everywhere", () => {
  const read = (name: string) => readFileSync(join(root, name), "utf8"), mine = JSON.parse(read("package.json")), lock = JSON.parse(read("package-lock.json")), needs = mine.engines.node.replace(">=", "");
  assert.deepEqual([lock.version, lock.packages[""].version, read("CITATION.cff").match(/^version: (.+)$/m)![1]], [mine.version, mine.version, mine.version]);
  assert.equal(lock.packages[""].engines.node, mine.engines.node); assert.ok(readme.includes(`[Node.js](https://nodejs.org) ${needs} or newer`));
  // what is checked after a push is checked before the site goes public too
  const steps = (name: string) => [...read(`.github/workflows/${name}.yml`).matchAll(/- run: (.+)/g)].map((m) => m[1]);
  assert.deepEqual(steps("publish"), steps("check"));
});

test("every file that the README links to is there, and so is the heading", () => {
  for (const [, path, heading] of readme.matchAll(/\]\((?!https?:)([^)#]+)(?:#([^)]+))?\)/g)) {
    assert.ok(existsSync(join(root, path!)), path);
    if (!heading) continue;
    const headings = [...readFileSync(join(root, path!), "utf8").matchAll(/^#+ (.+)$/gm)].map(([, h]) => h!.toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/ /g, "-"));
    assert.ok(headings.includes(heading), `${path}#${heading}`);
  }
});
