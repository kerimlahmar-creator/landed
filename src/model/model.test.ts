import assert from "node:assert/strict";
import { test } from "node:test";
import { inCents } from "./cents.ts";
import { answer, ranges, START } from "./model.ts";
import { dutyOn, pickLine, rateFor, rateOn } from "./tariff.ts";
import { SLICES, type Country, type Pair, type Settings, type Shoe, type Tariff } from "./types.ts";

const near = (got: number, want: number, by = 5e-5) => assert.ok(Math.abs(got - want) <= by, `${got} is not ${want}`);
const change = (after: Partial<Shoe>, rest: Partial<Settings> = {}): Settings => ({ ...START, ...rest, after: { ...START.after, ...after } });
const slices = (p: Pair) => SLICES.reduce((sum, k) => sum + p[k], 0);

/** Every mix of country, shoe and tariff, at three prices and with extreme shares. */
function* everything(): Generator<Settings> {
  for (const price of [40, 120, 250])
    for (const country of ["VNM", "CHN", "IDN", "KHM", "IND"] as Country[])
      for (const [upper, use, band] of [["textile", "sport", false], ["textile", "casual", false], ["plastic", "sport", true], ["plastic", "casual", false], ["leather", "sport", false]] as const)
        for (const tariff of ["2024", "2025-10", "today", "proposed", 0, 200] as Tariff[])
          for (const [shopper_share, factory_share] of [[0, 0], [0.7, 0.05], [1, 0.5]] as const)
            yield { price, before: START.before, after: { country, upper, use, band, tariff }, shopper_share, factory_share };
}

test("the example in the spec, to a hundredth of a cent", () => {
  const { before, after, bill, pays, rate } = answer(START);
  assert.deepEqual([rate.before.line, rate.after.line], ["6404.11.90", "6404.11.90"]);
  near(rate.before.whole, 0.2);
  near(rate.after.whole, 0.325);
  const want: [Pair, Partial<Pair>][] = [
    [before, { materials: 12.6, workers: 5.32, running: 7, factory_profit: 3.08, factory_price: 28, freight: 0.73, landed: 34.462, discount: 12, list: 120 }],
    [after, { materials: 12.6, workers: 5.32, running: 7, factory_profit: 2.9078, factory_price: 27.8278, freight: 0.73, landed: 37.7331, discount: 12, list: 122.2898 }],
  ];
  for (const [pair, numbers] of want) for (const [k, v] of Object.entries(numbers)) near(pair[k as keyof Pair], v);
  near(before.duty + before.fees, 5.732);
  near(after.duty + after.fees, 9.1752);
  near(before.wholesale - before.landed, 25.538);
  near(after.wholesale - after.landed, 25.0473);
  near(after.paid - after.wholesale, 47.5093);
  near(bill.total, 3.4432);
  near(pays.shopper, 2.2898);
  near(pays.brand, 0.4907);
  near(pays.store, 0.4907);
  near(pays.factory, 0.1722);
});

test("the slices add up to the list price, and the bill to what everyone pays", () => {
  for (const s of everything()) {
    const { before, after, bill, pays, pays_low_share, pays_high_share } = answer(s);
    near(slices(before), before.list, 1e-9);
    near(slices(after), after.list, 1e-9);
    for (const p of [pays, pays_low_share, pays_high_share]) near(p.shopper + p.brand + p.store + p.factory, bill.total, 1e-9);
  }
});

test("the factory absorbs exactly the share that was set, and both steps make the whole", () => {
  for (const s of everything()) {
    const { bill, pays, since_2024: since } = answer(s);
    near(since.pays.factory, s.factory_share * since.bill.total, 1e-9);
    near(since.pays.shopper, s.shopper_share * (since.bill.total - since.pays.factory), 1e-9);
    near(since.bill.making, 0, 1e-12);
    near(since.bill.freight, 0, 1e-12);
    // from the pair before to this shoe in 2024, and from there to the pair after
    const first = answer({ ...s, after: { ...s.after, tariff: "2024" } });
    near(first.bill.total + since.bill.total, bill.total, 1e-9);
    for (const k of ["shopper", "brand", "store", "factory"] as const) near(first.pays[k] + since.pays[k], pays[k], 1e-9);
  }
});

test("rates by day, as the research note has them", () => {
  const whole = (country: string, entered: string, loaded = entered, line = "6404.11.90") => 100 * rateOn(line, country, 28, entered, loaded).whole;
  near(whole("VNM", "2024-07-01"), 20);
  near(whole("CHN", "2024-07-01"), 27.5);
  near(whole("VNM", "2025-10-15"), 40);
  near(whole("IND", "2025-10-15"), 70);
  near(whole("CHN", "2025-10-15"), 57.5);
  near(whole("CHN", "2026-12-23"), 40);
  near(whole("ITA", "2026-12-23", undefined, "6403.99.60"), 10);
  // Goods that were at sea when a duty began
  near(whole("VNM", "2025-04-20", "2025-03-20"), 20);
  near(whole("CHN", "2025-05-05", "2025-04-07"), 57.5);
  near(whole("ITA", "2025-08-20", "2025-08-01", "6403.99.60"), 18.5);
});

test("goods at sea, on the last day of each rule and on the day after", () => {
  // Dates and rates as the notices have them (docs/research/duties.md, section 2), each beside its neighbor. Base rate 20%.
  const extra = (country: string, entered: string, loaded = entered) => +(100 * rateOn("6404.11.90", country, 28, entered, loaded).whole - 20).toFixed(6);
  const days: [country: string, entered: string, loaded: string, points: number][] = [
    // Reciprocal duty: 10 points for goods loaded from April 5, 2025. Loaded before, it stayed off until June 15
    ["VNM", "2025-04-04", "2025-04-04", 0], ["VNM", "2025-04-05", "2025-04-05", 10], ["VNM", "2025-04-05", "2025-04-04", 0], ["VNM", "2025-06-15", "2025-04-04", 0], ["VNM", "2025-06-16", "2025-04-04", 10],
    // One day at 46. Loaded before April 9 it was 10, and before April 5 nothing: the earlier loading day decides
    ["VNM", "2025-04-09", "2025-04-09", 46], ["VNM", "2025-04-09", "2025-04-08", 10], ["VNM", "2025-04-09", "2025-04-04", 0], ["VNM", "2025-04-10", "2025-04-10", 10],
    ["CHN", "2025-05-13", "2025-04-10", 7.5 + 20 + 125], ["CHN", "2025-05-13", "2025-04-09", 7.5 + 20 + 10], ["CHN", "2025-05-13", "2025-04-04", 7.5 + 20], ["CHN", "2025-05-14", "2025-04-10", 7.5 + 20 + 10],
    // From 10 to 20 on August 7. Goods already loaded kept the 10 until October 4
    ["VNM", "2025-08-06", "2025-08-06", 10], ["VNM", "2025-08-07", "2025-08-07", 20], ["VNM", "2025-10-04", "2025-08-06", 10], ["VNM", "2025-10-05", "2025-08-06", 20],
    // India's second 25 points, on August 27, and its last day
    ["IND", "2025-08-27", "2025-08-27", 50], ["IND", "2025-09-16", "2025-08-26", 25], ["IND", "2025-09-17", "2025-08-26", 50], ["IND", "2026-02-06", "2026-02-06", 50], ["IND", "2026-02-07", "2026-02-07", 25],
    // China's first 10 points began on February 4, 2025, for goods loaded from February 1. They became 20 on March 4
    ["CHN", "2025-02-03", "2025-02-03", 7.5], ["CHN", "2025-02-04", "2025-02-01", 17.5], ["CHN", "2025-03-06", "2025-01-31", 7.5], ["CHN", "2025-03-07", "2025-01-31", 27.5], ["CHN", "2025-03-03", "2025-02-20", 17.5], ["CHN", "2025-03-04", "2025-02-20", 27.5],
    // February 24, 2026: the old duties end and 10 points take their place. July 24: 12.5 points for Vietnam. Four days of grace each time
    ["VNM", "2026-02-23", "2026-02-23", 20], ["VNM", "2026-02-24", "2026-02-24", 10], ["VNM", "2026-02-27", "2026-02-23", 0], ["VNM", "2026-02-28", "2026-02-23", 10],
    ["VNM", "2026-07-23", "2026-07-23", 10], ["VNM", "2026-07-24", "2026-07-24", 12.5], ["VNM", "2026-07-27", "2026-07-23", 0], ["VNM", "2026-07-28", "2026-07-23", 12.5],
  ];
  for (const [country, entered, loaded, points] of days) assert.equal(extra(country, entered, loaded), points, `${country}, loaded ${loaded}, entered ${entered}`);
  // Italy's deal lifts the whole duty to 15%, so 20% stays 20% and 8.5% becomes 15%. Goods that were at sea paid 10 points on top
  const italy = (line: string, entered: string, loaded = entered) => +(100 * rateOn(line, "ITA", 28, entered, loaded).whole).toFixed(6);
  assert.deepEqual([italy("6404.11.90", "2025-08-07"), italy("6403.99.60", "2025-08-07"), italy("6403.99.60", "2025-10-04", "2025-08-06"), italy("6403.99.60", "2025-10-05", "2025-08-06"), italy("6403.99.60", "2026-07-24"), italy("6403.99.60", "2026-07-27", "2026-07-23")], [20, 15, 18.5, 15, 10, 8.5]);
});

test("markups in percent, for comparison: $108 paid for $34.46 at the door, times what the door price rose", () => {
  near(answer(START).since_2024.percent_markups, (108 / 34.46199) * 3.2711, 0.0005);
  assert.equal(answer(change({ tariff: "2024" })).since_2024.percent_markups, 0);
  // the pair in the middle is this pair in 2024, with its own price in the store
  const s = change({ country: "CHN" }), first = answer(change({ country: "CHN", tariff: "2024" })).after, last = answer(s).after;
  near(answer(s).since_2024.percent_markups, (first.paid / first.landed) * (last.landed - first.landed), 1e-9);
});

test("the edges between cheap and dear shoes", () => {
  const duty = (value: number, use: "sport" | "casual") => {
    const line = pickLine({ upper: "textile", use, band: false }, value);
    return dutyOn(value, rateFor("2024", line, "VNM", value));
  };
  near(duty(12, "sport"), 3.3);
  near(duty(12.01, "sport"), 2.402);
  near(duty(12.01, "casual"), 1.0809);
  near(duty(6.5, "sport") / 6.5, 0.5135);
  near(duty(3.01, "sport") / 3.01, 0.674);
  near(duty(3, "sport") / 3, 0.48);
});

test("a proposal replaces only the duty it is meant to replace", () => {
  const { extras, whole } = answer(change({ country: "CHN", tariff: "proposed" })).rate.after;
  assert.deepEqual(extras.map((x) => x.percent), [7.5, 20]);
  near(whole, 0.475);
});

test("a lower tariff than in 2024 leaves the factory better off", () => {
  const { pays, after } = answer(change({ tariff: 0 }, { before: { ...START.before, country: "CHN" }, factory_share: 0.5 }));
  assert.ok(after.factory_price === after.cost && pays.factory === 0); // Vietnam paid no extra duty in 2024
  const china = answer(change({ country: "CHN", tariff: 0 }, { factory_share: 0.5 }));
  assert.ok(china.after.factory_price > china.after.cost && china.pays.factory < 0);
});

test("settings outside their limits are refused", () => {
  const bad: unknown[] = [
    { ...START, price: 39.99 }, { ...START, price: 251 }, { ...START, price: "120" }, { ...START, price: NaN },
    { ...START, shopper_share: 1.01 }, { ...START, factory_share: 0.51 },
    change({ tariff: 201 }), change({ tariff: -1 }), change({ tariff: "2023" as Tariff }),
    change({ country: "USA" as Country }), change({ band: 1 as unknown as boolean }),
  ];
  for (const s of bad) assert.throws(() => answer(s as Settings), RangeError);
  for (const price of [40, 250]) assert.doesNotThrow(() => answer({ ...START, price }));
});

test("a main number is never outside its range, also next to a value step", () => {
  for (const country of ["VNM", "KHM"] as const) {
    const s = change({ country, upper: "plastic", band: true }, { price: 54, before: { ...START.before, upper: "plastic", band: true } });
    const a = answer(s), r = ranges(s);
    for (const pair of ["before", "after"] as const) for (const k of SLICES) assert.ok(r[pair][k].low <= a[pair][k] && a[pair][k] <= r[pair][k].high, `${country} ${pair} ${k}`);
  }
});

test("the ranges hold the middle answer, and never change from run to run", () => {
  const { before, after, pays } = answer(START), r = ranges(START);
  for (const k of SLICES) assert.ok(r.before[k].low <= before[k] && before[k] <= r.before[k].high, k);
  for (const k of SLICES) assert.ok(r.after[k].low <= after[k] && after[k] <= r.after[k].high, k);
  assert.ok(r.pays.shopper.low < pays.shopper && pays.shopper < r.pays.shopper.high);
  assert.deepEqual(ranges(START), r);
});

test("cents add up to the price shown, also when a slice is a loss", () => {
  for (const s of everything()) {
    for (const pair of [answer(s).before, answer(s).after]) {
      const { slices: cents, list } = inCents(pair);
      assert.equal(SLICES.reduce((sum, k) => sum + cents[k], 0), list);
      for (const k of SLICES) assert.ok(Math.abs(cents[k] - pair[k] * 100) <= 1, k);
    }
  }
  assert.equal(inCents(answer(START).after).list, 12229);
});
