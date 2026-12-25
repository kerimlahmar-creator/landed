// Looked at after test 2 had run, to understand its result. It judges nothing and changes nothing.
//   node check/prices-after.ts        reads the two lists again and writes tests/results/prices-after.json
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readFactory, readListed, score, type Factory, type Listed } from "./prices.ts";

/** Three Adidas shoes stand far above all others. This company asked about them, not Adidas, and ruling NY N340597 says that they come from Dubai. */
const OUTSIDER = "N340597";
/** The maker sells the Mantra, the Altura and the Advance as climbing shoes. */
const CLIMBING = ["N322578", "N322579"];
/** The notes beside these prices say that they may be for another version of the shoe, or another year. */
const DOUBTFUL = ["N326863a", "N275798a", "N319182b", "N341161a", "N274418a"];
/** One of them was reported with another price too, on a page that nobody could open. */
const REPORTED = { id: "N274418a", price: 85 };
/** The first look put these two down as sold by the brand alone, and the second as sold by other shops too. Only then do they count. */
const MOVED = ["N320252a", "N333210a"];

/**
 * How sure is the middle of so few shoes? If they were drawn at random from all shoes, the true middle lies between these two of them 9 times in 10.
 * That needs no guess about how prices spread: each shoe is above the true middle or below it, like a coin.
 */
export function middleRange(shares: number[], sure = 0.9) {
  const sorted = [...shares].sort((a, b) => a - b), n = sorted.length;
  let k = 0, below = 0;
  for (let p = 0.5 ** n; 2 * (below + p) <= 1 - sure; k++) { below += p; p *= (n - k) / (k + 1); }
  return { ranks: [k, n + 1 - k], sure: 1 - 2 * below, low: sorted[k - 1]!, high: sorted[n - k]! };
}

export function after(factory: Factory[], listed: Listed[]) {
  const all = score(factory, listed), theirs = all.shoes.filter((s) => s.ruling === OUTSIDER);
  const leave = (...rulings: string[]) => { const r = score(factory.filter((f) => !rulings.includes(f.ruling)), listed); return { verdict: r.verdict, ...r.all, closer: r.closer }; };
  const climbing = all.shoes.filter((s) => CLIMBING.includes(s.ruling));
  /** The test again without some of the shoes, or with that other price. */
  const other = (without: string[], price = false) => { const r = score(factory.filter((f) => !without.includes(f.id)), listed.map((l) => (price && l.id === REPORTED.id ? { ...l, price: REPORTED.price } : l))); return { shoes: r.all.shoes, middle: r.all.middle, verdict: r.verdict }; };
  /** How much hangs on any one brand: the test again, each time without one of them. */
  const turns = [...new Set(all.shoes.map((s) => s.brand))].sort().map((brand) => {
    const r = score(factory.filter((f) => f.brand !== brand), listed);
    return { brand, middle: r.all.middle, verdict: r.verdict };
  });
  /** Years between the ruling and the list price. */
  const priced = new Map(listed.map((l) => [l.id, l.year]));
  const gaps = all.shoes.map((s) => (priced.get(s.id) ? Math.abs(Number(priced.get(s.id)) - Number(s.year)) : null));
  return {
    middle_range: middleRange(all.shoes.map((s) => s.share)),
    outsider: { ruling: OUTSIDER, shoes: theirs.length, brands: [...new Set(theirs.map((s) => s.brand))], lowest: Math.min(...theirs.map((s) => s.share)) },
    without_outsider: leave(OUTSIDER),
    climbing: { rulings: CLIMBING, shoes: climbing.length, styles: climbing.map((s) => s.style).sort(), brands: [...new Set(climbing.map((s) => s.brand))] },
    without_climbing: leave(...CLIMBING),
    without_both: leave(OUTSIDER, ...CLIMBING),
    price_years: { within_one: gaps.filter((g) => g !== null && g <= 1).length, further: gaps.filter((g) => g !== null && g > 1).length, unknown: gaps.filter((g) => g === null).length },
    doubts: { ids: DOUBTFUL, reported: REPORTED, moved: MOVED, without_doubtful: other(DOUBTFUL), with_reported: other([], true), without_moved: other(MOVED), with_both: other(MOVED, true) },
    one_brand_left_out: { brands: turns.length, lowest: Math.min(...turns.map((t) => t.middle)), highest: Math.max(...turns.map((t) => t.middle)), missed_without: turns.filter((t) => t.verdict !== "passed").map((t) => t.brand) },
  };
}
export type PricesAfter = ReturnType<typeof after>;

if (import.meta.main) {
  const root = join(import.meta.dirname, ".."), file = (n: string) => readFileSync(join(root, "tests", n), "utf8");
  const result = after(readFactory(file("factory-prices.csv")), readListed(file("list-prices.csv")));
  writeFileSync(join(root, "tests/results/prices-after.json"), JSON.stringify(result, null, 1) + "\n");
  console.log(result);
}
