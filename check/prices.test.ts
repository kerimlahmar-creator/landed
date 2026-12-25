// Tries test 2 itself on invented shoes: a right model has to pass, and a wrong one must not.
import assert from "node:assert/strict";
import test from "node:test";
import { parse } from "./csv.ts";
import { middleRange } from "./prices-after.ts";
import { MODEL, readFactory, readListed, score, type Factory, type Listed } from "./prices.ts";

let seed = 11;
const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const bell = () => Math.sqrt(-2 * Math.log(random())) * Math.cos(2 * Math.PI * random());

/** Invented shoes for which the factory really gets about `share` of the list price, give or take 7 points. */
function world(share: number, shoes: number, change: (f: Factory, l: Listed, i: number) => void = () => {}) {
  const factory: Factory[] = [], listed: Listed[] = [];
  for (let i = 0; i < shoes; i++) {
    const price = 45 + Math.round(150 * random()), id = `X${i}`;
    const f: Factory = { id, ruling: id, date: `20${12 + (i % 14)}-03-01`, importer: "Invented", brand: `Brand ${i % 9}`, style: `Style ${i}`, fob: price * Math.max(0.05, share + 0.07 * bell()), counts: true, why_not: "" };
    const l: Listed = { id, price, year: f.date.slice(0, 4), url: "", chain: "brand and store", note: "" };
    change(f, l, i);
    factory.push(f); listed.push(l);
  }
  return score(factory, listed);
}
const passes = (share: number, shoes: number, tries = 4000) => {
  let n = 0;
  for (let i = 0; i < tries; i++) n += world(share, shoes).verdict === "passed" ? 1 : 0;
  return n / tries;
};

test("it passes a right model and catches a wrong one about as often as the rules say", () => {
  const right15 = passes(MODEL, 15), right25 = passes(MODEL, 25), five = passes(MODEL + 0.05, 20), seven = passes(MODEL + 0.07, 20), low = passes(MODEL - 0.07, 20);
  console.log(`  passes: right with 15 shoes ${right15.toFixed(2)}, with 25 ${right25.toFixed(2)}, off by 5 points ${five.toFixed(2)}, by 7 ${seven.toFixed(2)} and ${low.toFixed(2)}`);
  assert.ok(right15 > 0.84 && right25 > 0.91);
  assert.ok(five < 0.3 && seven < 0.1 && low < 0.1);
});

test("fewer than 12 shoes can't tell, however good they look", () => {
  assert.equal(world(MODEL, 11).verdict, "can't tell");
  assert.notEqual(world(MODEL, 12).verdict, "can't tell");
});

test("what doesn't count is listed with its reason, and changes nothing", () => {
  const r = world(MODEL, 40, (f, l, i) => {
    if (i < 5) l.chain = "one seller";
    else if (i < 8) l.price = null;
    else if (i < 10) l.price = 39.99;
    else if (i < 11) l.price = 250.01;
    else if (i < 13) l.chain = "unknown";
    else if (i < 16) { f.counts = false; f.why_not = "no laces"; f.fob = null; }
    else if (i === 17) { f.brand = "Brand 7"; f.style = "STYLE-16"; f.date = "2011-01-01"; } // the same style as number 16
  });
  assert.equal(r.shoes.length, 23);
  assert.equal(r.one_seller.length, 5);
  const why: Record<string, number> = {};
  for (const l of r.left_out) why[l.why] = (why[l.why] ?? 0) + 1;
  assert.deepEqual(why, { "no list price found": 3, "list price under $40 or over $250": 3, "not known whether a brand and a store both earn on it": 2, "no laces": 3, "the same style is in a newer ruling": 1 });
  assert.ok(r.left_out.some((l) => l.id === "X17"));
  assert.equal(r.shoes.length + r.one_seller.length + r.left_out.length, 40);
});

test("the marks are the ones in the rules, ends included", () => {
  const one = (share: number) => score(
    Array.from({ length: 13 }, (_, i) => ({ id: `${i}`, ruling: "", date: "2020-01-01", importer: "", brand: "B", style: `${i}`, fob: 100 * share, counts: true, why_not: "" })),
    Array.from({ length: 13 }, (_, i) => ({ id: `${i}`, price: 100, year: "", url: "", chain: "brand and store", note: "" })));
  assert.deepEqual([0.199, 0.2, 0.267, 0.268].map((s) => one(s).verdict), ["missed", "passed", "passed", "missed"]);
  assert.equal(one(0.24).closer, "model");
  assert.equal(one(0.245).closer, "rival");
});

test("the range of the middle holds the true middle nine times in ten, however the shoes spread", () => {
  assert.deepEqual(middleRange(Array.from({ length: 30 }, (_, i) => i + 1)).ranks, [11, 20]); // as in the tables of statistics books
  assert.deepEqual(middleRange(Array.from({ length: 12 }, (_, i) => i + 1)).ranks, [3, 10]);
  for (const [draw, middle] of [[() => bell(), 0], [() => random() ** 3, 0.125], [() => Math.exp(bell()), 1]] as const) {
    let held = 0;
    for (let i = 0; i < 4000; i++) { const { low, high } = middleRange(Array.from({ length: 30 }, draw)); if (low <= middle && middle <= high) held++; }
    assert.ok(held / 4000 > 0.885 && held / 4000 < 0.918, `${held / 4000}`);
  }
});

test("the lists are read as they were written", () => {
  assert.deepEqual(parse('a,b\r\n"x, ""y""",2\n'), [{ a: 'x, "y"', b: "2" }]);
  assert.throws(() => parse("a,b\n1\n"));
  const f = readFactory("id,ruling,date,importer,brand,style,line,adult,laces,closed_toe_heel,kind,fob,quote,counts,why_not\nN1a,N1,2020-02-03,Shoes Inc,,Runner 5,6404.11.90,yes,yes,yes,sneaker,21.5,\"at $21.50, f.o.b.\",yes,\n");
  const l = readListed("id,list_price,price_year,url,chain,chain_why,note\nN1a,,,,unknown,,nothing found\n");
  assert.equal(f[0]!.fob, 21.5);
  assert.equal(l[0]!.price, null);
  assert.deepEqual(score(f, l).left_out, [{ id: "N1a", brand: "Shoes Inc", style: "Runner 5", why: "no list price found" }]);
});
