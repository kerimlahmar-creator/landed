// The page may round and rephrase, but it may not say anything the model doesn't.
import assert from "node:assert/strict";
import { test } from "node:test";
import { shareCents } from "../model/cents.ts";
import { answer, rangeOf, ranges } from "../model/model.ts";
import { BOXES, cents, dollars, money } from "./boxes.ts";
import { inside } from "./details.ts";
import { setWord } from "./letters.ts";
import { BANDS, COUNTRIES, DAYS, OPENS, toSettings, UPPERS, USES, type Choice } from "./state.ts";
import { losses, whoPays } from "./words.ts";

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

test("what is in a box adds up to the box", () => {
  for (const c of choices) {
    const s = toSettings(c), a = answer(s), amount = dollars(a.after), whole = cents(a.after);
    BOXES.forEach(({ id }, i) => {
      const { rows } = inside(id, a, s);
      if (!rows.length) return;
      assert.ok(Math.abs(rows.reduce((sum, [, x]) => sum + x, 0) - amount[i]!) < 1e-9, `${id} in ${JSON.stringify(c)}`);
      assert.equal(shareCents(rows.map(([, x]) => x), whole[i]! / 100).parts.reduce((x, y) => x + y, 0), whole[i]);
    });
  }
});

const read = (c: Choice) => whoPays(answer(toSettings(c)), c).map((x) => (typeof x === "string" ? x : x.b)).join("");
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
    const a = answer(toSettings(c)), text = losses(a);
    for (const [who, profit] of [["factory", a.after.factory_profit], ["brand", a.after.brand_profit], ["store", a.after.store_profit]] as const) {
      const cents = Math.round(profit * 100);
      if (cents < 0) some++;
      assert.equal(text?.includes(`the ${who} loses ${money(-cents)}`) ?? false, cents < 0, `${who} ${profit}: ${text}`);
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

test("a word fills exactly the width it was given", () => {
  for (const { word } of BOXES.filter((b) => b.word)) for (const width of [137, 192, 443, 900]) for (const height of [9, 40, 215, 500]) {
    const { letters, stem, press } = setWord(word, width, height);
    const last = letters.at(-1)!, xs = [...last.d.matchAll(/[ML](-?[\d.]+) /g)].map((m) => +m[1]!);
    const end = last.x + Math.max(...xs), flat = /[EFT]$/.test(word); // these end in an open arm, the others in a stem
    assert.ok(Math.abs(end + (flat ? 0 : stem / 2) - width) < 0.02, `${word} at ${width} ends at ${end}`);
    assert.ok(press > 0 && press <= 1);
  }
  assert.equal(money(-5), "−$0.05");
});
