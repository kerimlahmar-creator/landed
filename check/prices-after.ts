// Looked at after test 2 had run, to understand its result. It judges nothing and changes nothing.
//   node check/prices-after.ts        reads the two lists again and writes tests/results/prices-after.json
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readFactory, readListed, score } from "./prices.ts";

/** Three Adidas shoes stand far above all others. This company asked about them, not Adidas, and ruling NY N340597 says that they come from Dubai. */
const OUTSIDER = "N340597";
const root = join(import.meta.dirname, ".."), file = (n: string) => readFileSync(join(root, "tests", n), "utf8");
const factory = readFactory(file("factory-prices.csv")), listed = readListed(file("list-prices.csv"));
const all = score(factory, listed), theirs = all.shoes.filter((s) => s.ruling === OUTSIDER);
const without = score(factory.filter((f) => f.ruling !== OUTSIDER), listed);
/** How much hangs on any one brand: the test again, each time without one of them. */
const turns = [...new Set(all.shoes.map((s) => s.brand))].sort().map((brand) => {
  const r = score(factory.filter((f) => f.brand !== brand), listed);
  return { brand, middle: r.all.middle, verdict: r.verdict };
});
const result = {
  outsider: { ruling: OUTSIDER, shoes: theirs.length, brands: [...new Set(theirs.map((s) => s.brand))], lowest: Math.min(...theirs.map((s) => s.share)) },
  without_outsider: { verdict: without.verdict, ...without.all, closer: without.closer },
  one_brand_left_out: { brands: turns.length, lowest: Math.min(...turns.map((t) => t.middle)), highest: Math.max(...turns.map((t) => t.middle)), missed_without: turns.filter((t) => t.verdict !== "passed").map((t) => t.brand) },
};
export type PricesAfter = typeof result;
writeFileSync(join(root, "tests/results/prices-after.json"), JSON.stringify(result, null, 1) + "\n");
console.log(result);
