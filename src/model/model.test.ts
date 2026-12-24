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
  for (const price of [40, 120, 200])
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
    { ...START, price: 39.99 }, { ...START, price: 201 }, { ...START, price: "120" }, { ...START, price: NaN },
    { ...START, shopper_share: 1.01 }, { ...START, factory_share: 0.51 },
    change({ tariff: 201 }), change({ tariff: -1 }), change({ tariff: "2023" as Tariff }),
    change({ country: "USA" as Country }), change({ band: 1 as unknown as boolean }),
  ];
  for (const s of bad) assert.throws(() => answer(s as Settings), RangeError);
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
