// The page may round and rephrase, but it may not say anything the model doesn't.
import assert from "node:assert/strict";
import { test } from "node:test";
import { shareCents } from "../model/cents.ts";
import { answer, rangeOf, ranges } from "../model/model.ts";
import { BOXES, cents, dollars, money } from "./boxes.ts";
import { inside } from "./details.ts";
import { setWord } from "./letters.ts";
import { BANDS, COUNTRIES, DAYS, OPENS, toSettings, UPPERS, USES, type Choice } from "./state.ts";
import { whoPays } from "./words.ts";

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

test("the sentence about who pays adds up and never breaks", () => {
  for (const c of choices) {
    const text = whoPays(answer(toSettings(c)), c).map((x) => (typeof x === "string" ? x : x.b)).join("");
    assert.doesNotMatch(text, /NaN|undefined|Infinity|  /);
    assert.match(text, /\.$/);
  }
  const { pays, bill } = answer(toSettings(OPENS));
  assert.equal(whoPays(answer(toSettings(OPENS)), OPENS).map((x) => (typeof x === "string" ? x : x.b)).join(""), "Today’s tariff takes $3.45 more than in 2024. The shopper pays $2.32 of it, the brand and the store $0.99, and the factory $0.14.");
  assert.ok(Math.abs(pays.shopper + pays.brand + pays.store + pays.factory - bill.total) < 1e-9);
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
