// The page may round and rephrase, but it may not say anything the model doesn't.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { MARKS as BILL } from "../../check/companies.ts";
import { MARKS, MODEL } from "../../check/prices.ts";
import { shareCents } from "../model/cents.ts";
import { START, answer, rangeOf, ranges } from "../model/model.ts";
import { BOXES, cents, dollars, usd } from "./boxes.ts";
import { inside } from "./details.ts";
import { money } from "./money.ts";
import { BANDS, COUNTRIES, DAYS, OPENS, toSettings, UPPERS, USES, type Choice } from "./state.ts";
import { holds, losses, short, whoPays, type Piece } from "./words.ts";

const choices: Choice[] = [];
for (const { id: country } of COUNTRIES) for (const { id: upper } of UPPERS) for (const { id: use } of USES) for (const { id: band } of BANDS) for (const { id: day } of DAYS)
  for (const [price, own, shopper, factory] of [[120, 50, 70, 5], [40, 0, 0, 50], [200, 200, 100, 0], [77, 13, 7, 36]] as const) choices.push({ ...OPENS, country, upper, use, band, day, price, own, shopper, factory });

test("the boxes hold all of the list price, and nothing twice", () => {
  for (const c of choices) {
    const { after } = answer(toSettings(c));
    assert.ok(Math.abs(dollars(after).reduce((a, b) => a + b, 0) - after.list) < 1e-9);
    assert.equal(cents(after).reduce((a, b) => a + b, 0), Math.floor(after.list * 100 + 0.5));
  }
});

test("what is in a layer adds up to the layer", () => {
  for (const c of choices) {
    const m = money(c), amount = dollars(m.answer.after), whole = cents(m.answer.after);
    BOXES.forEach(({ id }, i) => {
      const { rows } = inside(id, m);
      if (!rows.length) return;
      assert.ok(Math.abs(rows.reduce((sum, [, x]) => sum + x, 0) - amount[i]!) < 1e-9, `${id} in ${JSON.stringify(c)}`);
      assert.equal(shareCents(rows.map(([, x]) => x), whole[i]! / 100).parts.reduce((x, y) => x + y, 0), whole[i]);
    });
  }
});

const text = (pieces: Piece[]) => pieces.map((x) => (typeof x === "string" ? x : x.b)).join("");
const read = (c: Choice) => text(whoPays(money(c)));
const START_PAGE = "Today’s tariff takes $3.44 more than in 2024. If the factory pays 5% of that and shoppers 70% of the rest, it comes to $0.17 for the factory, $2.29 for shoppers, and $0.98 for the brand and the store. Studies of other goods put the shoppers’ part anywhere from $0.23 to $3.27.";

test("the sentences about who pays never break, and never state an assumption as a finding", () => {
  assert.equal(read(OPENS), START_PAGE);
  for (const c of choices) {
    const text = read(c);
    assert.doesNotMatch(text, /NaN|undefined|Infinity|  |−/, text);
    assert.match(text, /\.$/);
    if (text.includes("for shoppers") || text.includes("for them")) assert.match(text, /\. If (the factory|shoppers) /, text);
    if (c.day === "2025-10") assert.match(text, /Importers can claim \$\d+\.\d\d a pair back/, text);
    if (c.day === "proposed") assert.match(text, /would take up to \$/, text);
  }
});

test("the amounts in a sentence add up to the amount it starts with", () => {
  const dollarsIn = (s: string) => [...s.matchAll(/nothing|\$([\d,]+\.\d\d)/g)].map((m) => (m[1] ? Math.round(+m[1].replace(",", "") * 100) : 0));
  for (const c of choices) {
    const text = read(c), split = text.match(/ (?:takes|took|would take) (?:up to )?(\S+) (?:more|less) than in 2024\. If ([^.]|\.\d)*\./)?.[0];
    if (split) {
      const [whole, ...parts] = dollarsIn(split);
      assert.equal(parts.reduce((x, y) => x + y, 0), whole, text);
    }
    const compared = text.match(/^In 2024, this pair from .*? cost (\S+) (more|less) .*?: (.*?)\. /);
    if (compared) {
      const parts = [...compared[3]!.matchAll(/\$([\d.]+) (more|less)/g)].reduce((sum, m) => sum + Math.round(+m[1]! * 100) * (m[2] === "more" ? 1 : -1), 0);
      assert.equal(parts, Math.round(+compared[1]!.slice(1) * 100) * (compared[2] === "more" ? 1 : -1), text);
    }
  }
});

test("a loss is said, with the right amount, and only when there is one", () => {
  let some = 0;
  for (const c of choices) {
    const m = money(c), a = m.answer, text = losses(m);
    for (const [who, profit] of [["factory", a.after.factory_profit], ["brand", a.after.brand_profit], ["store", a.after.store_profit]] as const) {
      const cents = Math.round(profit * 100);
      if (cents < 0) some++;
      assert.equal(text?.includes(`the ${who} loses ${usd(-cents)}`) ?? false, cents < 0, `${who} ${profit}: ${text}`);
    }
  }
  assert.ok(some > 100);
});

test("the range of one slice is the range the model gives, and a sum is narrower than its parts", () => {
  const s = toSettings(OPENS), all = ranges(s);
  assert.deepEqual(rangeOf(s, (after) => after.materials), all.after.materials);
  const store = rangeOf(s, (after) => after.store_costs + after.store_profit);
  assert.ok(store.high - store.low < all.after.store_costs.high - all.after.store_costs.low + all.after.store_profit.high - all.after.store_profit.low);
});

test("what the sentences say is what the layers show, to the cent", () => {
  for (const c of choices) {
    const m = money(c), old = money({ ...c, day: "2024" });
    assert.equal(m.layers.reduce((sum, l) => sum + l.cents, 0), m.list);
    assert.equal(m.pays.shoppers, m.list - m.was);
    assert.equal(m.pays.factory + m.pays.shoppers + m.pays.brand + m.pays.store, m.rise);
    assert.equal(m.was, old.list);
    const { bill, pays } = m.answer.since_2024; // and it is still the model's own answer, rounded
    for (const [shown, exact] of [[m.rise, bill.total], [m.pays.shoppers, pays.shopper], [m.pays.factory, pays.factory], [m.pays.brand, pays.brand], [m.pays.store, pays.store]] as const) assert.ok(Math.abs(shown - exact * 100) <= 1.5, `${shown} for ${exact} in ${JSON.stringify(c)}`);
  }
});

test("the first screen says who gets the most, what the workers get, and what the tariff does", () => {
  const start = money(OPENS), amountIn = (s: string) => Math.round(+s.replace(/[$,]/g, "") * 100);
  assert.equal(text(holds(start)), "This shoe holds your $120. The store gets the most, $47.51. The workers who made it get $5.32.");
  assert.equal(text(short(start)), "Today’s tariff takes $3.44 more than in 2024. If shoppers pay 67% of that, $2.29 runs over the top.");
  const kinds = new Set<string>();
  for (const c of choices) {
    const m = money(c), who = text(holds(m)), what = text(short(m));
    for (const s of [who, what]) { assert.doesNotMatch(s, /NaN|undefined|Infinity|  |−/, s); assert.match(s, /\.$/); }
    const [, most, workers] = who.match(/the most, (\S+)\. The workers who made it get (\S+)\.$/)!.map(amountIn);
    assert.equal(most, Math.max(...m.layers.filter((l) => l.id !== "discount").map((l) => l.cents)), who);
    assert.equal(workers, m.layers.find((l) => l.id === "workers")!.cents, who);
    const told = what.match(/^[^.]*? (\$[\d,.]+) (?:more|less) than in 2024\. If shoppers \S+ (\S+) of that, (.*)\.$/);
    if (!told) { assert.match(what, /before the new tariffs|nobody (paid|pays|would pay) more/, what); continue; }
    assert.equal(amountIn(told[1]!), Math.abs(m.rise), what);
    kinds.add(told[3]!.replace(/\$[\d,.]+/g, "$"));
    const part = m.pays.shoppers / m.rise, says = { none: 0, all: 1 }[told[2]!] ?? parseFloat(told[2]!) / 100;
    assert.ok(Math.abs(part - says) <= 0.005 + 1.5 / Math.abs(m.rise) + 1e-9, `${what} It is ${part}.`);
    const paid = told[3]!.match(/\$[\d,.]*\d/)!.map(amountIn)[0];
    if (told[3]!.includes("over the top")) assert.equal(m.list, c.price * 100 + paid!, what);
    else if (told[3]!.includes("list price")) assert.equal(m.list, paid, what);
    else assert.equal(Math.abs(m.pays.shoppers), paid, what);
  }
  assert.ok(kinds.size >= 7, [...kinds].join("; "));
  assert.equal(usd(-5), "−$0.05");
});

test("what the page says about the tests is what the tests found", () => {
  const read = (name: string) => JSON.parse(readFileSync(new URL(`../../tests/results/${name}.json`, import.meta.url), "utf8"));
  const page = readFileSync(new URL("../../index.html", import.meta.url), "utf8"), r = read("customs"), last = r.by_year.at(-1);
  assert.ok(page.includes(`<h3>What customs really charged</h3><p><strong>${r.pass ? "Passed" : "Missed"}.</strong>`));
  for (const said of [
    `$${Math.round(r.value / 1e9)} billion worth of shoes`,
    `${Math.round(100 * r.got.quiet_share)}% of the table’s rates are within half a point`,
    `off by ${r.got.middle.toFixed(1)} points, and the rate printed in the law by ${r.got.rival.toFixed(1)}`,
    `in ${last.year} only ${Math.round(100 * last.quiet.close)}% are within half a point`,
    `customs charged ${(100 * (1 - last.charged / last.table)).toFixed(1)}% less than it expects`,
  ]) assert.ok(page.includes(said), said);

  const p = read("prices"), after = read("prices-after"), pct = (x: number) => `${(100 * x).toFixed(1)}%`;
  assert.ok(page.includes(`<h3>Factory prices that customs made public</h3><p><strong>${p.verdict === "passed" ? "Passed, but only just" : "Missed"}.</strong>`));
  assert.deepEqual([after.without_outsider.verdict, p.verdict], ["missed", "passed"]); // that is what "only just" and "a miss" stand on
  for (const said of [
    `In the middle of ${p.all.shoes} such shoes, the factory gets ${pct(p.all.middle)} of the list price`,
    `The model says ${pct(MODEL)}, and anything from ${Math.round(100 * MARKS.low)}% to ${pct(MARKS.high)} was a pass`,
    `${after.outsider.shoes} of the ${p.all.shoes} look like wholesale prices, not factory prices. Without them it’s ${pct(after.without_outsider.middle)}`,
    `only ${p.all.inside} of the ${p.all.shoes} lie between ${Math.round(100 * MARKS.low)}% and ${pct(MARKS.high)}`,
  ]) assert.ok(page.includes(said), said);

  const c = read("companies"), others = read("companies-after").other_readings, needed = Math.ceil(BILL.hits * c.counted - 1e-9);
  assert.ok(page.includes(`<h3>What shoe companies say tariffs cost them</h3><p><strong>${c.verdict === "missed" ? "Missed" : "Passed"}.</strong>`));
  for (const o of others) assert.equal(o.verdict, "missed", o.reading); // no other reading of the rules would have saved it
  for (const said of [
    `Only ${c.hits} of the ${c.counted} bills came within about a third of the company’s own figure, and ${needed} had to`,
    `The middle bill is ${Math.round(100 * (c.middle - 1))}% too high`,
  ]) assert.ok(page.includes(said), said);

  // All three lean the same way: customs charged less than the table, factories get less than the model, companies say less than their bills.
  const smaller = (last.charged / last.table) * (p.all.middle / MODEL), { duty } = ranges(START).after, today = answer(START).after.duty * smaller;
  assert.ok(last.charged < last.table && p.all.middle < MODEL && c.middle > 1);
  assert.ok(page.includes(`it would be about ${Math.round(100 * (1 - smaller))}% smaller, just under the range that this page calls likely`));
  assert.ok(today < duty.low && today > 0.95 * duty.low, `${today} and ${duty.low}`);
});
