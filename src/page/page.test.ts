// The page may round and rephrase, but it may not say anything the model doesn't.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import duties from "../../data/duties.json" with { type: "json" };
import { MARKS as BILL } from "../../check/companies.ts";
import { MARKS as CUSTOMS } from "../../check/customs.ts";
import { MARKS, MODEL } from "../../check/prices.ts";
import { shareCents } from "../model/cents.ts";
import { START, answer, rangeOf, ranges } from "../model/model.ts";
import { BOXES, cents, dollars, usd } from "./boxes.ts";
import { inside } from "./details.ts";
import { money } from "./money.ts";
import { BANDS, COUNTRIES, DAYS, OPENS, toSettings, UPPERS, USES, type Choice } from "./state.ts";
import { holds, losses, percentMarkups, short, whoPays, type Piece } from "./words.ts";

const choices: Choice[] = [];
for (const { id: country } of COUNTRIES) for (const { id: upper } of UPPERS) for (const { id: use } of USES) for (const { id: band } of BANDS) for (const { id: day } of DAYS)
  for (const [price, own, shopper, factory] of [[120, 50, 70, 5], [40, 0, 0, 50], [200, 200, 100, 0], [77, 13, 7, 36], [90, 4, 100, 25]] as const) choices.push({ ...OPENS, country, upper, use, band, day, price, own, shopper, factory });

test("the boxes hold all of the list price, and nothing twice", () => {
  for (const c of choices) {
    const { after } = answer(toSettings(c));
    assert.ok(Math.abs(dollars(after).reduce((a, b) => a + b, 0) - after.list) < 1e-9);
    assert.equal(cents(after).reduce((a, b) => a + b, 0), Math.floor(after.list * 100 + 0.5));
  }
});

test("whoever picks plastic starts with the common kind, and its 20%", () => {
  const { rate } = answer(toSettings({ ...OPENS, upper: "plastic" }));
  assert.deepEqual([rate.after.line, rate.after.base_percent], ["6402.99.90", 20]);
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
const START_PAGE = "The tariff of December 2026 takes $3.44 more than in 2024. If the factory pays 5% of that and shoppers 70% of the rest, it comes to $0.17 for the factory, $2.29 for shoppers, and $0.98 for the brand and the store. At 7%, the lowest result below, shoppers would pay $0.23, and at 100% $3.27.";

test("the sentences about who pays never break, and never state an assumption as a finding", () => {
  assert.equal(read(OPENS), START_PAGE);
  for (const c of choices) {
    const text = read(c);
    assert.doesNotMatch(text, /NaN|undefined|Infinity|  |−/, text);
    assert.match(text, /\.$/);
    if (text.includes("for shoppers") || text.includes("for them")) assert.match(text, /\. If (the factory|shoppers) /, text);
    assert.doesNotMatch(text, /anywhere from|[Tt]oday’s tariff/, text); // no range as if studies had found it, and no date that gets old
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
  assert.ok(some > 30, String(some));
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
    assert.equal(m.pays.shoppers, m.list - 100 * c.price); assert.equal(old.list, 100 * c.price);
    assert.equal(m.pays.factory + m.pays.shoppers + m.pays.brand + m.pays.store, m.rise);
    const { bill, pays } = m.answer.since_2024; // and it is still the model's own answer, rounded
    for (const [shown, exact] of [[m.rise, bill.total], [m.pays.shoppers, pays.shopper], [m.pays.factory, pays.factory], [m.pays.brand, pays.brand], [m.pays.store, pays.store]] as const) assert.ok(Math.abs(shown - exact * 100) <= 1.5, `${shown} for ${exact} in ${JSON.stringify(c)}`);
  }
});

test("the first screen says who gets the most, what the work costs, and who pays for the tariff", () => {
  const start = money(OPENS), amountIn = (s: string) => (s === "nothing" ? 0 : Math.round(+s.replace(/[$,]/g, "") * 100));
  assert.equal(text(holds(start)), "This shoe holds your $120. If you buy it in a store, the store gets the most, $47.51. The work of making it costs $5.32.");
  assert.equal(text(short(start)), "The tariff of December 2026 takes $3.44 more than in 2024. If it splits the way the US budget office assumes, you pay $2.29 of that, and it runs over the top. The factory, the brand and the store pay the rest.");
  const kinds = new Set<string>();
  for (const c of choices) {
    const m = money(c), who = text(holds(m)), what = text(short(m));
    for (const s of [who, what]) { assert.doesNotMatch(s, /NaN|undefined|Infinity|  |−/, s); assert.match(s, /\.$/); }
    assert.ok(who.startsWith(`This shoe holds your $${c.price}. `), who);
    assert.doesNotMatch(who, /workers? .*(get|earn)/, who); // it is what their work costs the factory, and not what they take home
    const [, most, work] = who.match(/ the most, (\S+)\. The work of making it costs (\S+)\.$/)!.map(amountIn);
    assert.equal(most, Math.max(...m.layers.filter((l) => l.id !== "discount").map((l) => l.cents)), who);
    assert.equal(work, m.layers.find((l) => l.id === "workers")!.cents, who);

    if (c.day === "2024") { assert.equal(what, "This is the price of 2024, before the new tariffs."); continue; }
    const told = what.match(/^(?:The|Your) .*?(?:takes|took|would take) (?:up to )?(\S+) (more|less) than in 2024\. If it splits the way (the US budget office assumes|you set it below), (.*?)\.(?= The |$)(?: (The .*?) (pays?|paid|would pay|saves?|saved|would save) (the rest|it)\.)?$/);
    if (!told) { assert.match(what, / the same as in 2024, so nobody (paid|pays|would pay) more\.$/); assert.equal(m.rise, 0); continue; }
    const [, whole, more, split, goes, others, theirs, what2] = told as unknown as [string, string, string, string, string, string?, string?, string?], up = more === "more";
    const [, verb, yours] = goes.match(/^you (.*?) (\S+) of that, and /) ?? [, undefined, "nothing"] as const;
    assert.equal(amountIn(whole), Math.abs(m.rise), what); assert.equal(up, m.rise > 0, what); assert.equal(split.startsWith("the US"), c.shopper === 70 && c.factory === 5, what);
    assert.equal(amountIn(yours!), Math.abs(m.list - 100 * c.price), what); if (others) assert.equal(what2, verb ? "the rest" : "it", what); if (verb) assert.equal(verb, { today: up ? "pay" : "save", "2025-10": up ? "paid" : "saved", proposed: up ? "would pay" : "would save", own: up ? "would pay" : "would save" }[c.day], what);
    assert.equal(/over the top/.test(goes), m.list > 100 * c.price, what); assert.equal(/full/.test(goes), m.list < 100 * c.price, what); assert.equal(/the price .* the same/.test(goes), m.list === 100 * c.price, what);
    // and the rest is said of just those who have a part in it
    assert.equal(others !== undefined, Math.abs(m.rise) !== Math.abs(m.pays.shoppers), what);
    if (others) { assert.deepEqual([/factory/.test(others), /brand and the store/.test(others)], [m.pays.factory !== 0, m.pays.brand !== 0 || m.pays.store !== 0], what); if (c.day === "today") assert.equal(theirs!.endsWith("s"), others === "The factory", what); }
    kinds.add(`${goes} ${others} ${theirs}`);
  }
  assert.ok(kinds.size >= 12, `${kinds.size}: ${[...kinds].join("; ")}`);
  assert.equal(usd(-5), "−$0.05");
});

test("what shoppers would pay with markups in percent is said, and is more than the whole rise", () => {
  assert.equal(text(percentMarkups(money(OPENS))), "If the brand and the store kept their markups in percent instead, the $3.44 would cost shoppers $10.25.");
  for (const c of choices) {
    const m = money(c), said = text(percentMarkups(m)), { percent_markups } = answer(toSettings(c)).since_2024;
    if (m.rise <= 0) { assert.equal(said, ""); continue; }
    assert.ok(said.endsWith(`would cost shoppers ${usd(Math.round(percent_markups * 100))}.`), said);
    assert.ok(percent_markups * 100 > m.rise, said);
  }
});

test("what the page says about the tests is what the tests found", () => {
  const read = (name: string) => JSON.parse(readFileSync(new URL(`../../tests/results/${name}.json`, import.meta.url), "utf8"));
  const page = readFileSync(new URL("../../index.html", import.meta.url), "utf8"), pct = (x: number) => `${(100 * x).toFixed(1)}%`, whole = (x: number) => `${Math.round(100 * x)}%`;
  const verdict = (title: string) => page.match(new RegExp(`<h3>${title}</h3>\\s*<p class="verdict">([^<]+)</p>`))?.[1];
  const said = (list: string[]) => { for (const s of list) assert.ok(page.includes(s), s); };

  const r = read("customs"), more = read("customs-after"), last = r.by_year.at(-1);
  assert.equal(verdict("What customs records show"), r.pass ? "Passed, for all years together" : "Missed");
  const failed = r.by_year.filter((y: { quiet: { close: number } }) => y.quiet.close < CUSTOMS.quiet_share).map((y: { year: string }) => y.year);
  assert.deepEqual(failed, ["2025", "2026"]);
  said([
    `$${Math.round(r.value / 1e9)} billion worth of shoes since 2017`,
    `${whole(r.got.quiet_share)} of the table’s rates are within half a point`,
    `typically off by ${r.got.middle.toFixed(1)} points, and the rate printed in the law by ${r.got.rival.toFixed(1)}`,
    `By value, the ${whole(r.got.quiet_share)} would be ${whole(more.by_value.all)}, and the ${whole(last.quiet.close)} of ${last.year} would be ${whole(more.by_value.by_year[last.year])}`,
    `Alone, ${failed.join(" and ")} would have failed, nearly always because the table was too high`,
    `The shoe that this page opens with is one of the misses. In all ${more.this_shoe.months} steady months since October 2025, the table was ${more.this_shoe.least.toFixed(1)} to ${more.this_shoe.most.toFixed(1)} points too high for it`, // other shoes and countries do better or worse
    `From October 2018 to December 2020, ${duties.cut_by_congress.lines.length} of the ${duties.lines.length} kinds are left out`,
  ]);

  const p = read("prices"), after = read("prices-after");
  assert.equal(verdict("Factory prices that customs made public"), p.verdict === "passed" ? "Passed, but only just" : "Missed");
  assert.deepEqual([after.without_outsider.verdict, after.without_climbing.verdict, p.verdict], ["missed", "missed", "passed"]); // that is what "only just" and "a miss" stand on
  assert.equal(pct(after.without_outsider.middle), pct(after.without_climbing.middle)); // one figure is said for both
  assert.deepEqual([after.outsider.shoes, after.climbing.shoes], [3, 3]);
  said([
    `For ${p.all.shoes} such shoes we found the list price too. In the middle of them, the factory got ${pct(p.all.middle)}`,
    `The model says ${pct(MODEL)}, and anything from ${whole(MARKS.low)} to ${pct(MARKS.high)} was a pass`,
    `Without either three, the middle is ${pct(after.without_outsider.middle)}, a miss`,
    `only ${p.all.inside} of the ${p.all.shoes} lie in the gray band`,
  ]);

  const c = read("companies"), others = read("companies-after").other_readings, needed = Math.ceil(BILL.hits * c.counted - 1e-9);
  assert.equal(verdict("What shoe companies say tariffs cost them"), c.verdict === "missed" ? "Missed" : "Passed");
  for (const o of others) assert.equal(o.verdict, "missed", o.reading); // no other reading of the rules would have saved it
  said([
    `Only ${c.hits} of the ${c.counted} bills came within about a third of the company’s own figure, and ${needed} had to`,
    `The middle bill is ${Math.round(100 * (c.middle - 1))}% too high`,
  ]);

  // All three lean the same way: customs charged less than the table, factories get less than the model, companies say less than their bills.
  const smaller = (factory: number) => (last.charged / last.table) * (factory / MODEL), { duty } = ranges(START).after, today = answer(START).after.duty;
  assert.ok(last.charged < last.table && p.all.middle < MODEL && c.middle > 1);
  said([`it would be about ${Math.round(100 * (1 - smaller(p.all.middle)))}% smaller, or ${Math.round(100 * (1 - smaller(after.without_outsider.middle)))}% if three odd prices are left out`, "For the shoe that this page opens with, both are under the range that it calls likely", "None of the tests can say who pays for the rise"]);
  for (const middle of [p.all.middle, after.without_outsider.middle]) assert.ok(today * smaller(middle) < duty.low);
});
