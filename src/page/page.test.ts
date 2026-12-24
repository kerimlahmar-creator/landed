// The page may round and rephrase, but it may not say anything the model doesn't.
import assert from "node:assert/strict";
import { test } from "node:test";
import { shareCents } from "../model/cents.ts";
import { answer, rangeOf, ranges } from "../model/model.ts";
import { BOXES, cents, dollars, usd } from "./boxes.ts";
import { inside } from "./details.ts";
import { money } from "./money.ts";
import { BANDS, COUNTRIES, DAYS, OPENS, toSettings, UPPERS, USES, type Choice } from "./state.ts";
import { losses, short, whoPays, type Piece } from "./words.ts";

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
const START_PAGE = "Today’s tariff takes $3.44 more than in 2024. If the factory takes 5% of that and shoppers pay 70% of the rest, it comes to $0.17 for the factory, $2.29 for shoppers, and $0.98 for the brand and the store. Studies of other goods put the shoppers’ part anywhere from $0.23 to $3.27.";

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

test("the two sentences on the first screen never break", () => {
  assert.equal(text(short(money(OPENS))), "Today’s tariff takes $3.44 more than in 2024. If the factory takes 5% of that and shoppers pay 70% of the rest, the list price goes from $120.00 to $122.29.");
  for (const c of choices) {
    const s = text(short(money(c)));
    assert.doesNotMatch(s, /NaN|undefined|Infinity|  |−/, s);
    assert.match(s, /\.$/);
  }
  assert.equal(usd(-5), "−$0.05");
});
