// Test 2: does the factory get 20% to 27% of the list price? The rules are in docs/SPEC.md, section 5.
// This file was finished on made-up shoes (prices.test.ts) and locked before the two lists were put together.
//   node check/prices.ts        reads tests/factory-prices.csv and tests/list-prices.csv, writes tests/results/prices.json
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import costs from "../data/costs.json" with { type: "json" };
import { number, parse } from "./csv.ts";
import { middle } from "./customs.ts";

/** One style in one customs ruling. Whoever made this list saw no list price. */
export interface Factory { id: string; ruling: string; date: string; importer: string; brand: string; style: string; fob: number | null; counts: boolean; why_not: string }
/** The same style in the shops. Whoever made this list saw no factory price. */
export interface Listed { id: string; price: number | null; year: string; url: string; chain: string; note: string }

/** The pass marks, word for word from the rules. */
export const MARKS = { low: 0.2, high: 0.267, fewest: 12, cheapest: 40, dearest: 250 };
/** What the model says, and the best-known breakdown. */
export const MODEL = costs.numbers.find((n) => n.id === "fob")!.mid, RIVAL = 0.25;
/** The chain that the model draws. The other answers are "one seller" and "unknown". */
export const CHAIN = "brand and store";

export interface Shoe { id: string; ruling: string; year: string; brand: string; style: string; fob: number; price: number; share: number; url: string }

const quarter = (list: number[], part: number) => {
  const s = [...list].sort((a, b) => a - b), at = (s.length - 1) * part, low = Math.floor(at);
  return s.length ? s[low]! + (at - low) * ((s[low + 1] ?? s[low]!) - s[low]!) : NaN;
};
const spread = (list: Shoe[]) => {
  const shares = list.map((s) => s.share);
  return { shoes: list.length, middle: middle(shares), lowest: Math.min(...shares), quarter: quarter(shares, 0.25), three_quarters: quarter(shares, 0.75), highest: Math.max(...shares), inside: shares.filter((s) => s >= MARKS.low && s <= MARKS.high).length };
};
const name = (f: Factory) => `${f.brand || f.importer} ${f.style}`.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function score(factory: Factory[], listed: Listed[]) {
  const prices = new Map(listed.map((l) => [l.id, l]));
  const left_out: { id: string; brand: string; style: string; why: string }[] = [], shoes: Shoe[] = [], one_seller: Shoe[] = [];
  const seen = new Set<string>();
  // The newest ruling first, so that a style with two rulings counts once, with the newer price.
  for (const f of [...factory].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? -1 : 1))) {
    const brand = f.brand || f.importer, out = (why: string) => left_out.push({ id: f.id, brand, style: f.style, why });
    if (!f.counts) { out(f.why_not || "not said"); continue; }
    if (f.fob === null || !(f.fob > 0)) throw new Error(`${f.id} counts, but has no factory price`);
    if (seen.has(name(f))) { out("the same style is in a newer ruling"); continue; }
    seen.add(name(f));
    const l = prices.get(f.id);
    if (!l || l.price === null) { out("no list price found"); continue; }
    if (l.price < MARKS.cheapest || l.price > MARKS.dearest) { out(`list price under $${MARKS.cheapest} or over $${MARKS.dearest}`); continue; }
    const shoe = { id: f.id, ruling: f.ruling, year: f.date.slice(0, 4), brand, style: f.style, fob: f.fob, price: l.price, share: f.fob / l.price, url: l.url };
    if (l.chain === CHAIN) shoes.push(shoe);
    else if (l.chain === "one seller") one_seller.push(shoe);
    else if (l.chain === "unknown") out("not known whether a brand and a store both earn on it");
    else throw new Error(`${f.id}: unknown chain "${l.chain}"`);
  }
  shoes.sort((a, b) => a.share - b.share);
  one_seller.sort((a, b) => a.share - b.share);
  const m = middle(shoes.map((s) => s.share)), brands = new Map<string, number[]>();
  for (const s of shoes) brands.set(s.brand.toLowerCase(), [...(brands.get(s.brand.toLowerCase()) ?? []), s.share]);
  return {
    verdict: shoes.length < MARKS.fewest ? "can't tell" : m >= MARKS.low && m <= MARKS.high ? "passed" : "missed",
    all: spread(shoes),
    /** Shown, not judged. */
    closer: Math.abs(m - MODEL) < Math.abs(m - RIVAL) ? "model" : "rival",
    each_brand_once: { brands: brands.size, middle: middle([...brands.values()].map(middle)) },
    one_seller_chain: spread(one_seller),
    shoes, one_seller, left_out,
  };
}

export const readFactory = (csv: string): Factory[] =>
  parse(csv).map((r) => {
    if (r.counts !== "yes" && r.counts !== "no") throw new Error(`${r.id}: counts is "${r.counts}"`);
    return { id: r.id!, ruling: r.ruling!, date: r.date!, importer: r.importer!, brand: r.brand!, style: r.style!, fob: number(r.fob), counts: r.counts === "yes", why_not: r.why_not! };
  });
export const readListed = (csv: string): Listed[] =>
  parse(csv).map((r) => ({ id: r.id!, price: number(r.list_price), year: r.price_year!, url: r.url!, chain: r.chain!, note: r.note! }));

if (import.meta.main) {
  const root = join(import.meta.dirname, ".."), file = (n: string) => readFileSync(join(root, "tests", n), "utf8");
  const result = score(readFactory(file("factory-prices.csv")), readListed(file("list-prices.csv")));
  mkdirSync(join(root, "tests/results"), { recursive: true });
  writeFileSync(join(root, "tests/results/prices.json"), JSON.stringify(result, null, 1) + "\n");
  console.log(`Test 2: ${result.verdict}`, result.all, "closer:", result.closer);
}
