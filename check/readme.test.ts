// What README.md says has to be what the model and the tests say.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { BOXES, cents, usd } from "../src/page/boxes.ts";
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
  assert.ok(readme.includes(`the factory pays ${OPENS.factory}% of the rise and shoppers pay ${OPENS.shopper}% of the rest`));
});

test("the README says what the tests found", () => {
  const customs = result("customs"), last = customs.by_year.at(-1), prices = result("prices"), after = result("prices-after"), bills = result("companies");
  assert.deepEqual([customs.pass, prices.verdict, after.without_outsider.verdict, bills.verdict], [true, "passed", "missed", "missed"]);
  for (const said of [
    `Only ${bills.hits} of the ${bills.counted} bills came within about a third of what the company says itself, and ${Math.ceil(BILL.hits * bills.counted - 1e-9)} had to`,
    `In the middle of ${prices.all.shoes} such shoes it is ${pct(prices.all.middle)} of the list price. The model says ${pct(MODEL)}, and ${100 * MARKS.low}% to ${pct(MARKS.high)} was a pass`,
    `${Math.round(100 * customs.got.quiet_share)}% of the tariff table's rates are within half a point of what customs charged, on $${Math.round(customs.value / 1e9)} billion worth of shoes in all. In ${last.year}, only ${Math.round(100 * last.quiet.close)}% are`,
    `it would be about ${Math.round(100 * (1 - (last.charged / last.table) * (prices.all.middle / MODEL)))}% smaller`,
  ]) assert.ok(readme.includes(said), said);
});

test("every file that the README links to is there, and so is the heading", () => {
  for (const [, path, heading] of readme.matchAll(/\]\((?!https?:)([^)#]+)(?:#([^)]+))?\)/g)) {
    assert.ok(existsSync(join(root, path!)), path);
    if (!heading) continue;
    const headings = [...readFileSync(join(root, path!), "utf8").matchAll(/^#+ (.+)$/gm)].map(([, h]) => h!.toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/ /g, "-"));
    assert.ok(headings.includes(heading), `${path}#${heading}`);
  }
});
