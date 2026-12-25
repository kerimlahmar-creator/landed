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
import { money, pointsFor } from "./money.ts";
import { BANDS, changes, COUNTRIES, DAYS, LIMITS, OPENS, outside, outsideOfAddress, readAddress, toAddress, toSettings, UPPERS, USES, type Choice } from "./state.ts";

const page = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const choices: Choice[] = [];
for (const { id: country } of COUNTRIES) for (const { id: upper } of UPPERS) for (const { id: use } of USES) for (const { id: band } of BANDS) for (const { id: day } of DAYS)
  for (const [price, own, shopper, factory] of [[120, 50, 70, 5], [40, 0, 0, 50], [250, 200, 100, 0], [77, 13, 7, 36], [90, 4, 100, 25]] as const) choices.push({ ...OPENS, country, upper, use, band, day, price, own, shopper, factory });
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
    assert.equal(of("pay").name, "You pay, on average"); assert.equal(of("total").name, "List price");
    near(of("pay").cents, 100 * after.paid, 1, `paid in ${where}`); near(of("total").cents, 100 * after.list, 0.5, `list price in ${where}`);
    const got = LAYERS.reduce((sum, [id]) => sum + of(id).cents, 0);
    assert.equal(got, of("total").cents, where); assert.equal(got - of("discount").cents, of("pay").cents, where);
  }
});

test("the rate under the knob, times what the factory is paid, plus the fees, is the tariff in the list", () => {
  for (const c of choices) {
    const { after, rate } = answer(toSettings(c)), text = strip(html.rate(money(c)));
    const [, percent, paid, fees, called] = text.match(/^([\d.]+)% of the (\S+) for materials, workers and factory, plus (\S+) (.+)$/) ?? assert.fail(text);
    near(+percent!, (100 * after.duty) / after.factory_price, 0.05, `rate in ${JSON.stringify(c)}`);
    near(toCents(paid!), 100 * after.factory_price, 0.5, "the factory's price"); near(toCents(fees!), 100 * after.fees, 0.5, "port fees");
    near((toCents(paid!) * +percent!) / 100 + toCents(fees!), rows(html.list(money(c))).find((r) => r.id === "tariff")!.cents, 2 + toCents(paid!) * 0.0005, text);
    // the law's own words: a percentage, on cheap shoes also cents a pair, and what came on top
    near(+percent!, rate.after.base_percent + rate.after.base_cents / after.factory_price + rate.after.extras.reduce((sum, x) => sum + x.percent, 0), 0.05, "the parts of the rate");
    // goods of the least developed countries owe no processing fee, only the one for the harbor (19 CFR 24.23(c)(1)(iv))
    assert.equal(called, c.country === "KHM" ? "harbor fee" : "port fees"); near(100 * after.fees, after.factory_price * (c.country === "KHM" ? 0.125 : 0.125 + 0.3464), 0.01, "the fees by the law");
  }
  assert.match(html.rate(money(pick({ price: 40 }))), /^<b>42\.2%<\/b>/); // it said 32.5% and left out the 90 cents a pair
});

test("the rail of the knob goes from the base rate to 200 points more, and the menu's tariffs stand on it with their rates", () => {
  const named = { "2024": "2024", "2025-10": "Oct 2025", today: "Dec 2026", proposed: "Proposed" } as const;
  for (const c of choices.filter((x) => x.shopper === 70)) {
    const { low, high, marks } = html.rail(money(c)), at = (tariff: Choice["day"], own = 0) => { const { after } = answer(toSettings({ ...c, day: tariff, own })); return +((100 * after.duty) / after.factory_price).toFixed(1); };
    const points = (day: Choice["day"]) => answer(toSettings({ ...c, day })).rate.after.extras.reduce((sum, x) => sum + x.percent, 0);
    assert.deepEqual([low, high], [at("own", 0), at("own", 200)].map((x) => `${x}%`));
    assert.deepEqual(marks.map((k) => k.name), Object.values(named));
    for (const [day, name] of Object.entries(named) as [keyof typeof named, string][]) {
      const k = marks.find((x) => x.name === name)!;
      near(html.points(k.at), points(day), 1e-6, `${name} on the rail`); assert.equal(k.percent, at(day), `the rate beside ${name}`);
      assert.equal(strip(html.pulled(money({ ...c, day }))).split(" ")[0], `${at(day)}%`);
    }
    // the number at the knob says whose tariff it is
    const own = strip(html.pulled(money({ ...c, day: "own" }))), same = Object.keys(named).some((day) => points(day as Choice["day"]) === c.own);
    assert.equal(own, `${at("own", c.own)}% ${same ? own.replace(/^\S+ /, "") : "Your own"}`); assert.equal(own.endsWith("Your own"), !same, own);
  }
  assert.equal(strip(html.pulled(money(OPENS))), "32.5% Dec 2026");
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

interface Study { share: number; same_percent?: number; who: string; published: number; about: string; url: string }
const STUDIES = { factory: costs.studies.factory_share, shopper: costs.studies.shopper_share } as Record<"factory" | "shopper", Study[]>;

test("there is one button for every result, and under it stand this pair's amount and just the studies that found it", () => {
  for (const c of [OPENS, pick({ day: "proposed", factory: 47 }), pick({ country: "CHN", day: "2025-10", shopper: 7 }), pick({ price: 40, day: "own", own: 100, factory: 0 }), pick({ day: "2024" }), pick({ country: "CHN", day: "own", own: 0 })])
    for (const part of ["factory", "shopper"] as const) {
      const results = STUDIES[part].flatMap((s) => [{ s, value: Math.round(100 * s.share), again: false }, ...(s.same_percent === undefined ? [] : [{ s, value: Math.round(100 * s.same_percent), again: true }])]);
      const buttons = [...html.chips(part, money(c)).matchAll(/<button type="button" data-set="(\w+)" value="(\d+)" aria-pressed="(\w+)" aria-label="([^"]+)">(\d+)%<\/button>/g)];
      assert.deepEqual(buttons.map((b) => +b[2]!), [...new Set(results.map((r) => r.value))].sort((a, b) => a - b));
      for (const [, name, value, on, spoken, percent] of buttons) {
        assert.equal(name, part); assert.equal(percent, value); assert.equal(on, String(+value! === c[part])); assert.ok(spoken!.includes(`${value}%`), spoken);
        const now = { ...c, [part]: +value! }, { pays, bill } = answer(toSettings(now)).since_2024, text = strip(html.source(part, money(now)));
        const [, said, amount] = text.match(/^(\d+)%(?: of the rest)?(?: is (\$[\d,]+\.\d\d))?\. /) ?? assert.fail(text);
        assert.equal(said, value);
        if (Math.abs(bill.total) < 0.005) assert.equal(amount, undefined, text); else near(toCents(amount!), Math.abs(100 * pays[part]), 1.5, `${part} at ${value}% in ${JSON.stringify(c)}`);
        const hits = results.filter((r) => r.value === +value!);
        assert.equal(html.source(part, money(now)).split("<a href").length - 1, hits.length, text);
        for (const { s, again } of hits) assert.ok(text.includes(`${s.who}, ${s.published}`) && (again ? text.includes(`As at ${Math.round(100 * s.share)}%, but with shoes going up by the same percent`) : text.includes(s.about.replace(/'/g, "’"))), text);
      }
    }
  assert.match(strip(html.source("factory", money(pick({ factory: 33 })))), /^33% is \$1\.\d\d\. No study found just that\.$/);
});

test("what the page says about the studies is what its two lists and the data hold", () => {
  const lists = [...page.matchAll(/<details class="all">([\s\S]*?)<\/details>/g)].map(([, s]) => ({ title: strip(s!.match(/<summary>(.*?)<\/summary>/)![1]!), items: [...s!.matchAll(/<li><b>([^<]+)<\/b> <span>(.*?)<\/span><\/li>/g)].map(([, found, text]) => ({ found: found!, text: strip(text!), link: /<a href="https:/.test(text!) })) }));
  assert.deepEqual(lists.map((l) => [l.title, l.items.length]), [["All twelve studies", 12], ["All ten studies", 10]]);
  const [factory, shopper] = lists as [typeof lists[0], typeof lists[0]];
  assert.ok(lists.every((l) => l.items.every((i) => i.link)));
  // every study behind a button stands in its list. The budget office only assumes, so it isn't one
  for (const [of, list] of [["factory", factory], ["shopper", shopper]] as const) for (const s of STUDIES[of]) assert.equal(list.items.some((i) => i.text.includes(`${s.who}, ${s.published}`)), s.who !== "Congressional Budget Office", s.who);

  const most = (s: string) => Math.max(0, ...[...s.matchAll(/(\d+)%/g)].map((m) => +m[1]!));
  assert.deepEqual(factory.items.filter((i) => most(i.found) > 20).map((i) => i.found), ["36%", "47%"]);
  assert.ok(page.includes("Ten of the twelve studies we found put it between nothing and a fifth. Two found more, so the knob stops at 50%.")); assert.equal(LIMITS.factory[1], 50);
  const kind = (found: string) => (/^(7%|35% so far|45% or more)$/.test(found) ? "less than a half" : /^(Half to all|61% to 80%)$/.test(found) ? "between a half and all" : /^(Almost all|About all)$/.test(found) || most(found) >= 100 ? "about all or more" : assert.fail(found));
  const count = (what: string) => shopper.items.filter((i) => kind(i.found) === what).length;
  assert.deepEqual(["less than a half", "between a half and all", "about all or more"].map(count), [3, 2, 5]);
  assert.ok(page.includes("We found ten studies of prices in shops, and none of shoes alone. Three found less than a half. One of these counts only the first months, and one is a lower bound. Two found between a half and all, and five about all or more. The page starts at 70%, because the US budget office assumes that importers pass on that much at first. For all goods together it expects 95%"));
  assert.equal(OPENS.shopper, 70);
  const shoes = STUDIES.shopper.find((s) => /shoes alone/i.test(s.about))!; assert.equal(shoes.share, 0.12); assert.match(shoes.about, /to February 2026.*probably too low by now.*worked out here/);
  assert.ok(page.includes("For shoes alone there is only a hint: 12% by February 2026, worked out here from one row of a table. It is probably too low by now."));
  assert.ok(page.includes("This page stops at 100%")); assert.equal(LIMITS.shopper[1], 100);
});

test("what the page says about the costs is what the data hold", () => {
  const n = (id: string) => costs.numbers.find((x) => x.id === id)!, dollars = (x: number) => `$${x.toFixed(2)}`;
  assert.ok(page.includes(`The factory gets ${(100 * n("fob").mid).toFixed(1)}% of the list price, and up to ${(100 * n("fob").high).toFixed(1)}% in the runs behind “Likely”.`));
  assert.deepEqual([n("wholesale").low, n("wholesale").mid, n("wholesale").high], [0.45, 0.5, 0.55]);
  assert.ok(page.includes(`At 45% or 55%, $${OPENS.price * 0.05} of every $${OPENS.price} would move between the brand and the store.`));
  assert.ok(page.includes("5.7% dearer to import") && page.includes(`On a $${OPENS.price} pair that would be about ${dollars(0.057 * n("fob").mid * OPENS.price)}.`));
  // the hint for shoes: 1% in the shops, and what this shoe would have done
  const autumn = answer(toSettings(pick({ day: "2025-10" }))).after.list / OPENS.price - 1;
  assert.ok(page.includes(`With 70%, the shoe that this page opens with would have gone up by about ${Math.round(100 * autumn)}%.`), String(autumn));
});

test("the straight glass is tall enough for every price, with a little room", () => {
  for (const c of choices) { const m = money(c), high = html.top(m); assert.ok(high * 100 > m.list * 1.02 && high < (m.list / 100) * 1.7, `${high} for ${m.list}`); assert.equal(high % 20, 0); }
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
  let over = 0;
  for (const c of [...choices.filter((x) => x.shopper !== 0), ...(["textile", "leather"] as const).flatMap((upper) => [5, 36].map((factory) => pick({ upper, price: 52, factory })))]) {
    const { after, rate } = answer(toSettings(c)), blocks = html.blocks(money(c), []).split("</details>"), of = (id: string) => blocks.find((b) => b.includes(`class="block ${id}"`))!;
    const { hour, name } = costs.countries[c.country], work = strip(of("workers"));
    assert.ok(work.includes(`An hour costs $${hour.toFixed(2)} in ${name}, on average in Japanese-owned factories of all kinds, so this would pay for about ${Math.round((60 * after.workers) / hour)} minutes.`), work);
    assert.equal(work.includes("This page assumes that a pair costs the same to make in every country."), c.country !== "VNM"); // that is an assumption, and it has to be said where it matters
    const tariff = of("tariff"), lines = [...tariff.matchAll(/<dt>([^<]+)<\/dt><dd>([^<]+)<\/dd>/g)].map(([, what, x]) => [what!, toCents(x!)] as const), base = duties.lines.find((l) => l.line === rate.after.line)!;
    assert.equal(lines[0]![0], `Base rate ${+base.percent.toFixed(1)}%${base.cents ? ` and ${base.cents}¢ a pair` : ""}`);
    near(lines[0]![1], (after.factory_price * base.percent) + base.cents, 1, "the base duty"); assert.equal(lines.at(-1)![0], c.country === "KHM" ? "Harbor fee" : "Port fees");
    lines.slice(1, -1).forEach(([what, cents]) => near(cents, after.factory_price * +what.match(/ ([\d.]+)%$/)![1]!, 1, what));
    assert.ok(strip(tariff).includes(`Taken on the factory’s $${(Math.round(after.factory_price * 100) / 100).toFixed(2)}, not on the store’s price.`), strip(tariff));
    assert.ok(tariff.includes({ textile: `To customs, a light and flexible shoe is a sneaker if it could be used for running or fast footwork.${c.use === "casual" ? " This one couldn’t." : ""}`, plastic: `Only 6% is due if ${c.band ? "a shoe" : "the shoe"} is more than 90% rubber or plastic on the outside`, leather: "This base rate is for men’s leather shoes. Women’s and unisex ones pay 10%." }[c.upper]), tariff);
    assert.equal(/forced labor duty is on nearly all goods/.test(tariff), lines.some(([what]) => /^Forced labor/.test(what))); // nobody should read it as something about this shoe
    assert.ok(tariff.includes('href="#lean"')); // the warning stands beside the amount
    assert.equal(/proposed the new rate on November 25, 2026, and it isn’t in force\. <a href="https:\/\/ustr\.gov\//.test(tariff), c.day === "proposed");
    // A knit pair, or a plastic one with a band, has cheaper lines at $12, $6.50 and $3. The model picks the line before the factory cuts its price.
    const steps = c.upper === "textile" || (c.upper === "plastic" && c.band), crossed = steps && [12, 6.5, 3].some((s) => after.cost > s && after.factory_price <= s);
    assert.equal(/takes this pair to a cheaper group/.test(tariff), crossed, JSON.stringify(c)); if (crossed) over++;
  }
  assert.ok(over >= 1, String(over));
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
  const notices = new Set<string>();
  for (const { id, name } of COUNTRIES) {
    const { percent, agreement } = duties.proposed.other[id], text = says({ country: id, day: "proposed" });
    assert.ok(text.includes(`It also names ${percent}% for ${name}${agreement ? ", if it signs an agreement" : " as an alternative"}.`), text);
    assert.match(text, /proposed it on November 25, 2026, and it isn’t in force/);
    const said = html.who(money(pick({ country: id, day: "proposed" }))); assert.match(said, /<a href="https:\/\/ustr\.gov\//);
    notices.add(said.match(/<a href="(https:\/\/www\.federalregister\.gov\/documents\/2026\/12\/03\/[^"]+)">the notice for (\w+)<\/a>$/)!.slice(1).join(" ")); assert.ok([...notices].at(-1)!.endsWith(` ${name}`));
  }
  assert.equal(notices.size, COUNTRIES.length); // each country has its own
  // a court may still take back what is new, and shoppers have gone to court for their part of what was taken back
  assert.match(html.who(money(OPENS)), /a US court was still deciding whether what is new in it is legal\. <a href="https:\/\/www\.troutman\.com\/[^"]+">The case<\/a>$/);
  assert.match(html.who(money(pick({ day: "2025-10" }))), /some are suing brands for it\. <a href="https:\/\/www\.thefashionlaw\.com\/[^"]+">The one against Nike<\/a>$/);
});

test("the page says what was changed, and what it couldn't show", () => {
  assert.equal(html.changed(money(OPENS)), "");
  assert.equal(strip(html.changed(money(pick({ country: "CHN" })))), "You changed the country. Start over");
  assert.equal(strip(html.changed(money(pick({ price: 90, use: "casual", day: "2024", factory: 9 })))), "You changed the price, the shoe, the tariff and who pays. Start over");
  // a link that somebody else made isn't what this visitor did
  assert.equal(strip(html.changed(money(pick({ country: "CHN", price: 90 })), [], "link")), "This link comes with changes: the price and the country. Start over");
  assert.equal(strip(html.changed(money(pick({ country: "CHN", price: 90 })), [], "both")), "Changed: the price and the country. Start over"); assert.equal(html.changed(money(OPENS), [], "link"), "");
  assert.equal(strip(html.changed(money(pick({ price: 250 })), [outside("price", 1000)!])), "This page goes from $40 to $250, so it shows $250. Start over");
  assert.deepEqual(changes(OPENS), []);
});

test("the price that a visitor sets is that of the pair they see, whichever it is", () => {
  for (const c of choices) {
    const { before, after } = answer(toSettings({ ...c, day: "2024" }));
    near(before.list, c.price, 1e-9, "in 2024"); near(after.list, c.price, 1e-9, "and without a new tariff nothing runs over");
    const { list } = answer(toSettings(c)).after; assert.equal(strip(html.tag(money(c))), `List price $${(Math.floor(list * 100 + 0.5) / 100).toFixed(2)} , and $${c.price} in 2024`);
    assert.equal(strip(html.was(money(c))), `It was $${c.price} in 2024`); assert.ok(strip(html.choices(money(c))).startsWith(`List price in 2024 $${c.price} `));
  }
  // another country changes the tariff and the freight, and nothing else that a pair costs
  for (const { id: country } of COUNTRIES) for (const id of ["materials", "workers", "factory"]) {
    const of = (from: Choice["country"]) => rows(html.list(money(pick({ country: from, day: "2024" })))).find((r) => r.id === id)!.cents;
    assert.equal(of(country), of("VNM"), `${id} from ${country}`);
  }
});

test("a tariff lower than that of 2024 is something to save, and every place says so", () => {
  const m = money(pick({ country: "CHN", day: "own", own: 0 })); // in 2024 a pair from China paid 7.5 points more
  assert.ok(m.rise < 0); assert.equal(html.asks(m), "Who saves when it falls?"); assert.match(strip(html.rise(m)), /^\$\d\.\d\d less than in 2024$/);
  assert.equal(strip(html.knob("factory", m)), "The factory saves 5%"); assert.equal(strip(html.knob("shopper", m)), "Shoppers save 70% of the rest");
  const [, saved, now] = strip(html.first(m)).match(/you would save \$(\d\.\d\d) of that, so the tag would go from \$120 to \$(\d+\.\d\d) , and the shoe wouldn’t be full\. The factory, the brand and the store would save the rest\./)!;
  near(+saved! + +now!, 120, 0.001, `${saved} and ${now}`);
  let some = 0;
  for (const c of choices) {
    const m = money(c), falls = answer(toSettings(c)).since_2024.bill.total < -0.005, all = [html.asks(m), html.knob("factory", m), html.knob("shopper", m)].map(strip).join(" "); if (falls) some++;
    if (m.rise !== 0) assert.equal(/saves?/.test(all) && !/pays?/.test(all), falls, all);
  }
  assert.ok(some >= 20, String(some));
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
    ["?price=1000", "price", 250, "This link asks for a list price of $1,000. This page goes from $40 to $250, so it shows $250."],
    ["?price=-5", "price", 40, "This link asks for a list price of −$5. This page goes from $40 to $250, so it shows $40."],
    ["?factory=80", "factory", 50, "This link asks for a factory’s part of 80%. This page goes from 0% to 50%, so it shows 50%."],
    ["?shopper=134", "shopper", 100, "This link asks for a shoppers’ part of 134%. This page goes from 0% to 100%, so it shows 100%."],
    // a tariff is always the whole rate, so on the knit pair with its 20% the 200 points are 220%
    ["?tariff=own&own=500", "own", 200, "This link asks for a tariff of 520%. This page goes from 20% to 220%, so it shows 220%."],
    ["?tariff=own&own=-30", "own", 0, "This link asks for a tariff of −10%. This pair pays 20% without any new tariff, so this page starts there."],
  ] as const) { assert.equal(readAddress(search)[id], got); assert.deepEqual(outsideOfAddress(search, money(readAddress(search)).base), [says]); }
  // what the page doesn't know is said too, and not just replaced
  for (const [search, id, says] of [
    ["?country=BGD", "country", "This link asks for “BGD” as a country, and this page doesn’t have that."], ["?tariff=2025", "day", "This link asks for “2025” as a tariff, and this page doesn’t have that."],
    ["?price=cheap", "price", "This link asks for “cheap” as a price, and this page doesn’t have that."], ["?band=yes", "band", "This link asks for “yes” as a kind of plastic shoe, and this page doesn’t have that."],
  ] as const) { assert.equal(readAddress(search)[id], OPENS[id], search); assert.deepEqual(outsideOfAddress(search), [says]); }
  assert.doesNotMatch(html.changed(money(OPENS), outsideOfAddress("?country=<img src=x>")), /<img/); // whatever stands in the address stays text
  // nothing was asked for, or the number isn't used: without tariff=own the page said that it shows 200 points, and showed December 2026
  for (const search of ["?price=", "?price=%20", "", "?own=500", "?tariff=today&own=500", "?utm=1"]) { assert.deepEqual(money(readAddress(search)).list, money(OPENS).list, search); assert.deepEqual(outsideOfAddress(search), [], search); }
  assert.equal(outside("price", 120), null);
  assert.doesNotThrow(() => answer(toSettings(readAddress("?price=1e9&own=-3&tariff=own&factory=99&shopper=900"))));
});

test("a link opens the page that it was copied from, and names only what differs from the start", () => {
  assert.equal(toAddress(OPENS), "");
  for (const c of choices) {
    const link = toAddress(c), back = readAddress(link), names = [...new URLSearchParams(link).keys()];
    assert.deepEqual(back, { ...c, own: c.day === "own" ? c.own : OPENS.own }, link); // a tariff of one's own only counts while it is chosen
    assert.deepEqual(outsideOfAddress(link), [], link); assert.equal(toAddress(back), link);
    assert.equal(names.length, (["price", "country", "upper", "use", "band", "day", "shopper", "factory"] as const).filter((k) => c[k] !== OPENS[k]).length + (c.day === "own" ? 1 : 0), link);
  }
});

test("under the material stands what it does to the tariff, and that is so", () => {
  for (const c of choices) {
    // a few cheap pairs owe cents too, and those are more of a percent when the factory has cut its price
    const base = (upper: Choice["upper"]) => { const { after, rate } = answer(toSettings({ ...c, upper })); return rate.after.base_percent + rate.after.base_cents / after.factory_price; };
    const said = html.list(money(c)).match(/<li class="row materials"[^>]*>.*?<small>([^<]+)<\/small>/)![1]!, here = base(c.upper), knit = base("textile");
    if (c.upper === "textile") assert.equal(said, "Changes only the tariff");
    else if (/same/.test(said)) assert.ok(Math.abs(here - knit) < 0.11, `${said}: ${here} and ${knit}`);
    else { const [, own, other] = said.match(/^Its base tariff is ([\d.]+)%, and knit’s ([\d.]+)%$/)!; near(+own!, here, 0.11, said); near(+other!, knit, 0.11, said); }
  }
});

test("whoever types a rate gets that rate", () => {
  for (const c of choices.filter((x) => x.shopper === 70 || x.price === 40)) {
    const { base } = money(c);
    for (let whole = Math.ceil(base * 10) / 10; whole <= base + 200; whole += 17.3) {
      const points = pointsFor(c, whole), { after } = answer(toSettings({ ...c, day: "own", own: points }));
      near((100 * after.duty) / after.factory_price, whole, 0.11, `${whole}% on ${JSON.stringify(c)}`);
    }
  }
  for (const [whole, points] of [[32.5, 12.5], [12.5, 0], [20, 0], [89.9, 69.9], [999, 200]] as const) assert.equal(pointsFor(OPENS, whole), points);
});

test("no setting puts anything odd into the page", () => {
  for (const c of choices) {
    const m = money(c), all = [html.list(m), html.first(m), html.choices(m), html.glass(m), html.blocks(m, []), html.rise(m), html.who(m), html.loss(m), html.more(m), html.payers(m), html.reach(m), html.pulled(m), html.asks(m), ...(["factory", "shopper"] as const).flatMap((of) => [html.knob(of, m), html.chips(of, m), html.source(of, m)])].join(" ").replace(/<small class="likely">undefined<\/small>/g, "");
    assert.doesNotMatch(all, /NaN|undefined|Infinity|\[object|null/, JSON.stringify(c));
    // a minus sign must not stay behind at the end of a line, and only what stands in these is never broken
    for (const [, before] of all.matchAll(/(<[^<>]*>)[^<>]*−\$/g)) assert.match(before!, /^<(b|dd)[ >]/, JSON.stringify(c));
  }
});
