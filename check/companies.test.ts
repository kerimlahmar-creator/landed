// Tries test 3 itself on invented companies: a right model has to pass, and the common mistake must not.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { answer, START } from "../src/model/model.ts";
import { imports2024, LANDED, newDuties, predict, readCompanies, readShares, score, weigh, type Company, type Stated } from "./companies.ts";
import { read } from "./customs.ts";

const imports = imports2024(read(readFileSync(new URL("../tests/imports.csv", import.meta.url), "utf8")));
const day = (d: string) => Date.parse(`${d}T00:00:00Z`) / 86_400_000;
let seed = 5;
const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

/** Invented companies of many sizes, some with their own countries, for a quarter or a whole year. */
function invent(n: number): Company[] {
  return Array.from({ length: n }, (_, i) => {
    const us = 1e8 * (1 + 30 * random()), sales = us * (4 + random()), cost = sales * (0.42 + 0.2 * random()), long = i % 3 === 0;
    return {
      company: `Company ${i}`, counts: "yes", why_not: "", period: "", currency: "USD", start: long ? "2025-01-01" : "2025-10-01", end: "2025-12-31",
      us_sales: us, covers: "US", all_sales: us * 1.8, year_sales: sales, year_cost: cost, year_stock: cost * (0.2 + 0.15 * random()),
      shares: (i % 2 ? { VNM: 40 + 30 * random(), CHN: 30 * random(), IDN: 20 } : {}) as Record<string, number>,
    };
  });
}
/** What each company says, if the truth is `bill`, and each counts in its own way. */
const say = (list: Company[], bill: (c: Company) => number, noise = 0.25): Stated[] =>
  list.map((c, i) => {
    const said = bill(c) * (1 - noise + 2 * noise * random());
    return i % 4 === 0 ? { company: c.company, figure: (100 * said) / c.all_sales!, unit: "points", url: "" } : { company: c.company, figure: said, unit: "money", url: "" };
  });
const often = (bill: (c: Company) => number, n = 7, tries = 300) => {
  let passed = 0;
  for (let i = 0; i < tries; i++) { const list = invent(n); passed += score(list, say(list, bill), imports).verdict === "passed" ? 1 : 0; }
  return passed / tries;
};

test("a right model passes, and mistakes of more than about a third don't", () => {
  const right = often((c) => predict(c, imports).bill), half = often((c) => predict(c, imports).bill / 1.6), twice = often((c) => predict(c, imports).bill * 1.6), quarter = often((c) => predict(c, imports).bill * 1.25);
  console.log(`  passes: right ${right.toFixed(2)}, off by a quarter ${quarter.toFixed(2)}, too high by 60% ${half.toFixed(2)}, too low by 60% ${twice.toFixed(2)}`);
  assert.ok(right > 0.97);
  assert.ok(half < 0.1 && twice < 0.1);
});

test("the common mistake, the rate times the sales, misses", () => {
  const list = invent(9), r = score(list, say(list, (c) => predict(c, imports).bill), imports);
  console.log(`  the rival's middle ratio: ${r.rival.middle.toFixed(2)}`);
  assert.equal(r.rival.would_pass, false);
});

test("only duties that began in 2025 or later count", () => {
  assert.equal(newDuties("CHN", day("2024-12-01")), 0); // the China technology case is older
  assert.equal(newDuties("VNM", day("2025-10-15")), 20);
  assert.equal(newDuties("CHN", day("2025-10-15")), 30);
  assert.ok(newDuties("VNM", day("2025-08-15")) < 20 && newDuties("VNM", day("2025-08-15")) >= 10); // some ships were under way
});

test("a company's bill is what the rules say", () => {
  const c: Company = { company: "A", counts: "yes", why_not: "", period: "", currency: "USD", start: "2025-12-01", end: "2025-12-10", us_sales: 1000, covers: "US", all_sales: 2000, year_sales: 100, year_cost: 50, year_stock: 5, shares: { VNM: 3, THA: 6, CHN: 1 } };
  const p = predict(c, imports);
  assert.equal(p.days_of_stock, 37); // 36.5, rounded
  assert.deepEqual(p.weights, { VNM: 0.75, CHN: 0.25 }); // Thailand isn't in the table
  assert.ok(Math.abs(p.extra - (0.75 * 20 + 0.25 * 30)) < 1.5, String(p.extra));
  assert.ok(Math.abs(p.bill - 1000 * 0.5 * 0.8125 * (p.extra / 100)) < 1e-9);
  assert.ok(Math.abs(predict({ ...c, shares: {} }, { VNM: 1 }).extra - 20) < 1e-9);
});

test("customs value as a share of landed cost is the model's own", () => {
  const { before } = answer(START);
  assert.ok(Math.abs(before.factory_price / before.landed - LANDED) < 0.00005, String(before.factory_price / before.landed));
});

test("too few companies can't tell, Nike is shown and doesn't count, and what is missing is listed", () => {
  const list = invent(7);
  list[0]!.counts = "shown"; list[1]!.counts = "no"; list[1]!.why_not = "no figure"; list[2]!.us_sales = null;
  const r = score(list, say(list, (c) => (c.us_sales === null ? 1 : predict(c, imports).bill), 0), imports);
  assert.equal(r.counted, 4);
  assert.equal(r.verdict, "can't tell");
  assert.equal(r.companies.at(-1)!.company, "Company 0");
  assert.deepEqual(r.left_out, [{ company: "Company 1", why: "no figure" }, { company: "Company 2", why: "the report doesn't give US sales" }]);
});

test("the tables are read as they were written", () => {
  assert.deepEqual(readShares("VNM 45; CHN 20.5"), { VNM: 45, CHN: 20.5 });
  assert.deepEqual(readShares(""), {});
  assert.deepEqual(weigh({ VNM: 1, XXX: 9 }), { VNM: 1 });
  assert.deepEqual(weigh({ DEU: 60, PRT: 15, ITA: 5, IND: 20 }), { ITA: 0.8, IND: 0.2 }); // one deal for the whole EU
  const head = "company,counts,why_not,period,period_start,period_end,currency,us_sales,us_covers,all_sales,year_sales,year_cost,year_stock,shares";
  assert.throws(() => readCompanies(`${head}\nA,yes,,Q4,2025-10-01,2025-12-31,USD,1,US,2,,3,4,\n`), /year_sales/);
  assert.equal(readCompanies(`${head}\nA,yes,,Q4,2025-10-01,2025-12-31,USD,1,US,2,5,3,4,VNM 1\n`)[0]!.year_stock, 4);
  const sum = Object.values(imports).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9 && imports.VNM! > imports.IND!);
});
