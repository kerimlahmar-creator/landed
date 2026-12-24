// What a visitor reads, taken back out of the HTML and held against the model and the data files.
// What is expected comes straight from answer() and never from money.ts, which is what the page itself is built from.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import costs from "../../data/costs.json" with { type: "json" };
import duties from "../../data/duties.json" with { type: "json" };
import { answer, rangeOf } from "../model/model.ts";
import type { Pair } from "../model/types.ts";
import * as html from "./html.ts";
import { money } from "./money.ts";
import { BANDS, changes, COUNTRIES, DAYS, LIMITS, OPENS, outside, outsideOfAddress, readAddress, toSettings, UPPERS, USES, type Choice } from "./state.ts";

const choices: Choice[] = [];
for (const { id: country } of COUNTRIES) for (const { id: upper } of UPPERS) for (const { id: use } of USES) for (const { id: band } of BANDS) for (const { id: day } of DAYS)
  for (const [price, own, shopper, factory] of [[120, 50, 70, 5], [40, 0, 0, 50], [200, 200, 100, 0], [77, 13, 7, 36]] as const) choices.push({ ...OPENS, country, upper, use, band, day, price, own, shopper, factory });
const pick = (part: Partial<Choice>): Choice => ({ ...OPENS, ...part });

const strip = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
/** "−$1,234.50" in cents. */
const toCents = (s: string) => { const [, minus, n] = s.match(/^(−?)\$([\d,]+\.\d\d)$/) ?? assert.fail(`not an amount: ${s}`); return Math.round(+n!.replace(/,/g, "") * 100) * (minus ? -1 : 1); };
const near = (shown: number, exact: number, slack: number, what: string) => assert.ok(Math.abs(shown - exact) <= slack + 1e-9, `${what}: ${shown} on the page, ${exact} in the model`);

/** Who gets what, put together from the thirteen slices once more, so that a slice in the wrong layer shows. */
const LAYERS: [id: string, name: string, dollars: (p: Pair) => number][] = [
  ["materials", "Materials", (p) => p.materials], ["workers", "Workers", (p) => p.workers], ["factory", "Factory", (p) => p.running + p.factory_profit], ["shipping", "Shipping", (p) => p.freight],
  ["tariff", "US tariff", (p) => p.duty + p.fees], ["brand", "Brand", (p) => p.brand_costs + p.brand_tax + p.brand_profit], ["store", "Store", (p) => p.store_costs + p.store_profit], ["discount", "Average discount", (p) => p.discount],
];
const rows = (list: string) => [...list.matchAll(/<li class="row (\w+)"[^>]*><span class="name">(.*?)<\/span><b>([^<]+)<\/b><\/li>/g)].map(([, id, name, cents]) => ({ id: id!, name: strip(name!), cents: toCents(cents!) }));

test("every row beside the shoe has the right name and the model's amount, and the rows add up", () => {
  for (const c of choices) {
    const { after } = answer(toSettings(c)), shown = rows(html.list(money(c))), where = JSON.stringify(c);
    assert.deepEqual(shown.map((r) => r.id), ["materials", "workers", "factory", "shipping", "tariff", "brand", "store", "pay", "discount", "total"]);
    const of = (id: string) => shown.find((r) => r.id === id)!;
    for (const [id, name, dollars] of LAYERS) { near(of(id).cents, 100 * dollars(after), id === "brand" ? 2 : 1.5, `${id} in ${where}`); assert.ok(of(id).name.startsWith(name), of(id).name); }
    assert.equal(of("pay").name, "You pay"); assert.equal(of("total").name, "List price");
    near(of("pay").cents, 100 * after.paid, 1, `paid in ${where}`); near(of("total").cents, 100 * after.list, 0.5, `list price in ${where}`);
    const got = LAYERS.reduce((sum, [id]) => sum + of(id).cents, 0);
    assert.equal(got, of("total").cents, where); assert.equal(got - of("discount").cents, of("pay").cents, where);
  }
});

test("the rate under the knob, times what the factory is paid, plus the port fees, is the tariff in the list", () => {
  for (const c of choices) {
    const { after, rate } = answer(toSettings(c)), text = strip(html.rate(money(c)));
    const [, percent, paid, fees] = text.match(/^([\d.]+)% of the (\S+) the factory is paid, plus (\S+) port fees$/) ?? assert.fail(text);
    near(+percent!, (100 * after.duty) / after.factory_price, 0.05, `rate in ${JSON.stringify(c)}`);
    near(toCents(paid!), 100 * after.factory_price, 0.5, "the factory's price"); near(toCents(fees!), 100 * after.fees, 0.5, "port fees");
    near((toCents(paid!) * +percent!) / 100 + toCents(fees!), rows(html.list(money(c))).find((r) => r.id === "tariff")!.cents, 2 + toCents(paid!) * 0.0005, text);
    // the law's own words: a percentage, on cheap shoes also cents a pair, and what came on top
    near(+percent!, rate.after.base_percent + rate.after.base_cents / after.factory_price + rate.after.extras.reduce((sum, x) => sum + x.percent, 0), 0.05, "the parts of the rate");
  }
  assert.match(html.rate(money(pick({ price: 40 }))), /^<b>42\.2%<\/b>/); // it said 32.5% and left out the 90 cents a pair
});

test("the rail of the knob goes from the base rate to 200 points more, with the menu's tariffs in the right places", () => {
  for (const c of choices.filter((x) => x.shopper === 70)) {
    const { low, high, marks } = html.rail(money(c)), at = (tariff: Choice["day"], own = 0) => { const { after } = answer(toSettings({ ...c, day: tariff, own })); return (100 * after.duty) / after.factory_price; };
    assert.deepEqual([low, high], [at("own", 0), at("own", 200)].map((x) => `${+x.toFixed(1)}%`));
    for (const [name, day] of [["2024", "2024"], ["Oct 2025", "2025-10"], ["Dec 2026", "today"], ["Proposed", "proposed"]] as const) {
      const extra = answer(toSettings({ ...c, day })).rate.after.extras.reduce((sum, x) => sum + x.percent, 0);
      near(html.points(marks.find((x) => x.name === name)!.at), extra, 1e-6, `${name} on the rail`);
    }
  }
  for (let p = 0; p <= 200; p++) near(html.points(html.along(p)), p, 1e-9, "there and back");
  assert.ok(html.along(0) === 0 && html.along(200) === 1);
});

test("the four who pay show the model's amounts under their own names, and the tube is cut in the same proportions", () => {
  for (const c of choices) {
    const m = money(c), { pays, bill } = answer(toSettings(c)).since_2024;
    const shown = [...html.payers(m).matchAll(/<li class="(\w+)"[^>]*><span>(\w+)<\/span> <b>([^<]+)<\/b>/g)].map(([, id, name, cents]) => [id, name, toCents(cents!)] as const);
    assert.deepEqual(shown.map(([id, name]) => [id, name]), [["factory", "Factory"], ["shoppers", "Shoppers"], ["brand", "Brand"], ["store", "Store"]]);
    const exact = [pays.factory, pays.shopper, pays.brand, pays.store];
    shown.forEach(([id, , cents], i) => near(cents, Math.abs(100 * exact[i]!), 1.5, `${id} in ${JSON.stringify(c)}`));
    near(shown.reduce((sum, [, , cents]) => sum + cents, 0), Math.abs(100 * bill.total), 1.5, "all four");
    const widths = [...html.parts(m).matchAll(/width:([\d.]+)%/g)].map(([, w]) => +w!);
    if (Math.abs(bill.total) < 0.005) { assert.deepEqual(widths, [0, 0, 0, 0]); continue; }
    near(widths.reduce((a, b) => a + b, 0), 100, 0.03, "the whole tube");
    widths.forEach((w, i) => near(w, (100 * exact[i]!) / bill.total, 0.02, `width ${i} in ${JSON.stringify(c)}`));
  }
});

test("a study's button says what it would set, and what this pair would cost then", () => {
  const { factory_share, shopper_share } = costs.studies;
  for (const c of [OPENS, pick({ day: "proposed", factory: 47 }), pick({ country: "CHN", day: "2025-10", shopper: 7 }), pick({ price: 40, day: "own", own: 100, factory: 0 }), pick({ day: "2024" })])
    for (const [of, list] of [["factory", factory_share], ["shopper", shopper_share]] as const) {
      const items = html.studies(of, money(c)).split("<li>").slice(1);
      assert.equal(items.length, list.length);
      list.forEach((study: { share: number; same_percent?: number | null; who: string; published: number; about: string }, i) => {
        const buttons = [...items[i]!.matchAll(/<button type="button" data-set="(\w+)" value="(\d+)" aria-pressed="(\w+)" aria-label="([^"]+)"><b>(\d+)%<\/b> ([^<]+)<\/button>/g)];
        assert.deepEqual(buttons.map((b) => +b[2]!), [study.share, ...(study.same_percent ? [study.same_percent] : [])].map((x) => Math.round(100 * x)));
        for (const [, name, value, on, spoken, percent, cents] of buttons) {
          assert.equal(name, of); assert.equal(percent, value); assert.equal(on, String(+value! === c[of]));
          const { pays } = answer(toSettings({ ...c, [of]: +value! })).since_2024;
          near(toCents(cents!), Math.abs(100 * pays[of]), 1.5, `${of} at ${value}% in ${JSON.stringify(c)}`);
          assert.ok(spoken!.includes(`${value}%`) && spoken!.includes(cents!), spoken);
        }
        assert.ok(strip(items[i]!).includes(`${study.who}, ${study.published}`), study.who);
      });
    }
  // and the marks in the tube are the same studies
  const marks = [...html.etched(money(pick({ factory: 0 }))).matchAll(/left:([\d.]+)%/g)].map(([, x]) => +x!);
  assert.deepEqual(marks, shopper_share.flatMap((s) => ("same_percent" in s && s.same_percent ? [s.share, s.same_percent] : [s.share])).map((x) => +(100 * x).toFixed(2)));
  const pushed = [...html.etched(money(pick({ factory: 50 }))).matchAll(/left:([\d.]+)%/g)].map(([, x]) => +x!);
  pushed.forEach((x, i) => near(x, 50 + marks[i]! / 2, 0.02, "a mark with half of the tube taken by the factory"));
});

test("what the page says about the studies is what the list holds", () => {
  const page = readFileSync(new URL("../../index.html", import.meta.url), "utf8"), { factory_share, shopper_share } = costs.studies;
  assert.deepEqual(factory_share.filter((s) => s.share > 0.2).map((s) => s.share), [0.36, 0.47]);
  assert.ok(page.includes("Two found more, 36% and 47%, so the knob stops at 50%.")); assert.equal(LIMITS.factory[1], 50);
  assert.ok(shopper_share.some((s) => s.share === 0.12 && /shoes/i.test(s.about)) && page.includes("For shoes alone there is only a hint, 12%."));
  assert.ok(page.includes("This page stops at 100%")); assert.equal(LIMITS.shopper[1], 100);
});

test("the straight glass has the same amounts, every layer's parts add up, and the likely range is that layer's own", () => {
  for (const c of [OPENS, pick({ country: "CHN", upper: "leather", day: "proposed", price: 88 }), pick({ country: "KHM", day: "own", own: 200, factory: 50, shopper: 0 })]) {
    const m = money(c), s = toSettings(c), { after } = answer(s), beside = rows(html.list(m)), likely = html.likely(m), blocks = html.blocks(m, likely).split("</details>").slice(0, -1);
    assert.deepEqual(blocks.map((b) => b.match(/class="block (\w+)"/)![1]), LAYERS.map(([id]) => id).reverse()); // as in the glass, from the top down
    for (const block of blocks) {
      const id = block.match(/class="block (\w+)"/)![1]!, [, name, dollars] = LAYERS.find(([x]) => x === id)!;
      const [, title, amount, range] = block.match(/<span class="name">([^<]+)<\/span> <b>([^<]+)<\/b> <small class="likely">([^<]+)<\/small>/)!;
      assert.equal(title, name); assert.equal(toCents(amount!), beside.find((r) => r.id === id)!.cents, id);
      const parts = [...block.matchAll(/<dd>([^<]+)<\/dd>/g)].map(([, x]) => toCents(x!));
      if (parts.length) assert.equal(parts.reduce((a, b) => a + b, 0), toCents(amount!), `the parts of ${id}`);
      const [low, high] = range!.match(/^Likely (\S+) to (\S+)$/)!.slice(1).map(toCents) as [number, number], want = rangeOf(s, dollars);
      near(low, 100 * want.low, 0.5, `${id}, low`); near(high, 100 * want.high, 0.5, `${id}, high`);
      assert.ok(low <= toCents(amount!) + 1 && toCents(amount!) - 1 <= high && low < high, `${id}: ${range} around ${amount}`);
    }
    // the height is the money, and the parts of a layer are cut where the money is
    const page = html.glass(m), top = html.top(m), heights = [...page.matchAll(/<i class="stand (\w+)" style="height:([\d.]+)%">/g)].map(([, id, h]) => [id, +h!] as const);
    for (const [id, h] of heights) near((h * top) / 100, Math.max(0, LAYERS.find(([x]) => x === id)![2](after)), 0.02, `height of ${id}`);
    near(+page.match(/<li class="full" style="bottom:([\d.]+)%">/)![1]!, (100 * after.list) / top, 0.02, "the mark of the list price");
    for (const [, at, d] of page.matchAll(/style="bottom:([\d.]+)%">\$(\d+)</g)) near(+at!, (100 * +d!) / top, 0.01, `the mark at $${d}`);
  }
});

test("the words inside a layer say what the model used", () => {
  for (const c of choices.filter((x) => x.shopper !== 0)) {
    const { after, rate } = answer(toSettings(c)), blocks = html.blocks(money(c), []).split("</details>"), of = (id: string) => blocks.find((b) => b.includes(`class="block ${id}"`))!;
    const { hour, name } = costs.countries[c.country], work = strip(of("workers"));
    assert.ok(work.includes(`An hour costs $${hour.toFixed(2)} in ${name}, which makes it about ${Math.round((60 * after.workers) / hour)} minutes of work.`), work);
    const tariff = of("tariff"), lines = [...tariff.matchAll(/<dt>([^<]+)<\/dt><dd>([^<]+)<\/dd>/g)].map(([, what, x]) => [what!, toCents(x!)] as const), base = duties.lines.find((l) => l.line === rate.after.line)!;
    assert.equal(lines[0]![0], `Base rate, ${+base.percent.toFixed(1)}%${base.cents ? ` and ${base.cents}¢ a pair` : ""}`);
    near(lines[0]![1], (after.factory_price * base.percent) + base.cents, 1, "the base duty"); assert.equal(lines.at(-1)![0], "Port fees");
    lines.slice(1, -1).forEach(([what, cents]) => near(cents, after.factory_price * +what.match(/, ([\d.]+)%$/)![1]!, 1, what));
    assert.ok(strip(tariff).includes(`Taken on the factory’s price, $${(Math.round(after.factory_price * 100) / 100).toFixed(2)},`), strip(tariff));
    assert.equal(/forced labor duty is on nearly all goods/.test(tariff), lines.some(([what]) => /^Forced labor/.test(what))); // nobody should read it as something about this shoe
    assert.ok(tariff.includes('href="#lean"')); // the warning stands beside the amount
  }
});

test("each stop on the way has the model's sum, and its glass holds just the layers that are in it", () => {
  for (const c of choices.filter((x) => x.shopper === 70 && x.day !== "2024")) {
    const m = money(c), { after } = answer(toSettings(c)), top = html.top(m);
    for (const [stop, holds] of [["factory_price", 3], ["landed", 5], ["wholesale", 6], ["paid", 7], ["list", 8]] as const) {
      near(toCents(html.sum(m, stop)), 100 * after[stop], 0.5, stop);
      const glass = [...html.cup(m, stop).matchAll(/<i class="stand (\w+)" style="height:([\d.]+)%">/g)];
      assert.deepEqual(glass.map(([, id]) => id), LAYERS.slice(0, holds).map(([id]) => id).reverse());
      if (LAYERS.every(([, , dollars]) => dollars(after) >= 0)) near(glass.reduce((sum, [, , h]) => sum + (+h! * top) / 100, 0), after[stop], 0.05, `the glass at ${stop}`);
    }
  }
});

test("who gets a refund, for how much, and what else the notice names", () => {
  const says = (part: Partial<Choice>) => strip(html.who(money(pick(part))));
  // struck down were 20 points for Vietnam, and 20 and 10 for China. Its 7.5 points under Section 301 stand
  for (const [country, struck] of [["VNM", 20], ["CHN", 30]] as const) {
    const { factory_price } = answer(toSettings(pick({ country, day: "2025-10" }))).after;
    assert.ok(says({ country, day: "2025-10" }).includes(`Importers can claim $${((factory_price * struck) / 100).toFixed(2)} a pair back`), says({ country, day: "2025-10" }));
  }
  for (const { id, name } of COUNTRIES) {
    const { percent, agreement } = duties.proposed.other[id], text = says({ country: id, day: "proposed" });
    assert.ok(text.includes(`It also names ${percent}% for ${name}${agreement ? ", if it signs an agreement" : " as an alternative"}.`), text);
    assert.match(text, /proposed it on November 25, 2026, and it isn’t in force/);
    assert.match(html.who(money(pick({ country: id, day: "proposed" }))), /<a href="https:\/\/ustr\.gov\//);
  }
});

test("the first screen says what was changed, and what it couldn't show", () => {
  assert.equal(html.changed(money(OPENS)), "");
  assert.equal(strip(html.changed(money(pick({ country: "CHN" })))), "You changed the country. Start over");
  assert.equal(strip(html.changed(money(pick({ price: 90, band: true, day: "2024", factory: 9 })))), "You changed the price, the shoe, the tariff and who pays. Start over");
  assert.equal(strip(html.changed(money(pick({ price: 200 })), [outside("price", 1000)!])), "You asked for a list price of $1,000. This page goes from $40 to $200, so it shows $200. Start over");
  assert.deepEqual(changes(OPENS), []);
  // a pair other than the knit one from Vietnam had its own price in 2024, so the $120 may not be called its price
  const price = (part: Partial<Choice>) => strip(html.was(money(pick(part)))) + " / " + strip(html.choices(money(pick(part))).split("</dt>")[0]!);
  assert.equal(price({}), "It was $120 in 2024 / List price in 2024"); assert.equal(price({ day: "proposed" }), "It was $120 in 2024 / List price in 2024");
  for (const part of [{ country: "CHN" }, { upper: "leather" }, { use: "casual" }] as Partial<Choice>[]) assert.equal(price(part), "Knit from Vietnam was $120 in 2024 / Knit pair from Vietnam, 2024");
});

test("what runs over is the list price less the price that was set", () => {
  for (const c of choices) {
    const { after } = answer(toSettings(c)), text = strip(html.over(money(c))), more = Math.floor(after.list * 100 + 0.5) - c.price * 100;
    if (more === 0) assert.equal(text, "");
    else assert.equal(text, more > 0 ? `$${(more / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })} of the list price runs over the top` : `The shoe is $${(-more / 100).toFixed(2)} short of full`);
  }
});

test("a number outside the limits is cut to fit, and the page says so", () => {
  for (const [search, id, got, says] of [
    ["?price=1000", "price", 200, "You asked for a list price of $1,000. This page goes from $40 to $200, so it shows $200."],
    ["?price=-5", "price", 40, "You asked for a list price of −$5. This page goes from $40 to $200, so it shows $40."],
    ["?tariff=own&own=500", "own", 200, "You asked for a tariff of 500 points. This page goes from 0 points to 200 points, so it shows 200 points."],
    ["?factory=80", "factory", 50, "You asked for a factory’s part of 80%. This page goes from 0% to 50%, so it shows 50%."],
    ["?shopper=134", "shopper", 100, "You asked for a shoppers’ part of 134%. This page goes from 0% to 100%, so it shows 100%."],
  ] as const) { assert.equal(readAddress(search)[id], got); assert.deepEqual(outsideOfAddress(search), [says]); }
  for (const search of ["?price=", "?price=%20", "?price=cheap", "?price=", ""]) { assert.equal(readAddress(search).price, OPENS.price, search); assert.deepEqual(outsideOfAddress(search), []); }
  assert.equal(outside("price", 120), null); assert.equal(readAddress("?country=XYZ").country, OPENS.country);
  assert.doesNotThrow(() => answer(toSettings(readAddress("?price=1e9&own=-3&tariff=own&factory=99&shopper=900"))));
});

test("no setting puts anything odd into the page", () => {
  for (const c of choices) {
    const m = money(c), all = [html.list(m), html.first(m), html.choices(m), html.glass(m), html.blocks(m, []), html.rise(m), html.who(m), html.loss(m), html.more(m), html.payers(m), html.reach(m)].join(" ").replace(/<small class="likely">undefined<\/small>/g, "");
    assert.doesNotMatch(all, /NaN|undefined|Infinity|\[object|null/, JSON.stringify(c));
  }
});
