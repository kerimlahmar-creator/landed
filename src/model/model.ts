// Who gets the money from a pair of sneakers, and who pays when something changes. docs/SPEC.md, section 3.
import { countries, middle, mixes, studies, type Numbers } from "./numbers.ts";
import { dutyOn, pickLine, portFees, rateFor } from "./tariff.ts";
import type { Answer, Bill, Change, Pair, Pays, Range, Ranges, Rate, Settings, Shoe } from "./types.ts";

/** Duty and port fees on one more dollar of customs value. */
const perDollar = (r: Rate, fee: number) => (r.base_percent + r.extras.reduce((sum, x) => sum + x.percent, 0)) / 100 + fee;

/** 3.3 and 3.4: what the pair costs to make, and what it has cost once it is through customs. */
function toTheStore(shoe: Shoe, price: number, factoryShare: number, n: Numbers) {
  const base = n.fob * price; // the Vietnam pair
  const total = n.materials + n.workers + n.running + n.factory_profit;
  const materials = (base * n.materials) / total;
  const running = (base * n.running) / total;
  const profit = (base * n.factory_profit) / total;
  let workers = (base * n.workers) / total;
  if (shoe.country !== "VNM") workers *= n.effort; // a pair costs about the same everywhere, although an hour of work doesn't
  const cost = materials + workers + running + profit;

  const line = pickLine(shoe, cost), fee = portFees(shoe.country);
  const rate = rateFor(shoe.tariff, line, shoe.country, cost);
  const in2024 = rateFor("2024", line, shoe.country, cost);
  // so that the cut is exactly the factory's share of what customs collects more than in 2024
  const factory_price = (cost * (1 + factoryShare * perDollar(in2024, fee))) / (1 + factoryShare * perDollar(rate, fee));
  const cut = cost - factory_price;

  const freight = countries[shoe.country].freight * n.freight;
  const duty = dutyOn(factory_price, rate);
  const fees = factory_price * fee;
  return { materials, workers, running, factory_profit: profit - cut, cost, cut, factory_price, freight, duty, fees, landed: factory_price + freight + duty + fees, rate };
}
type Landed = ReturnType<typeof toTheStore>;

/** 3.5: the rest of the list price, between the brand, the store and the discount. */
function split(l: Landed, wholesale: number, paid: number, list: number, brand_costs: number, store_costs: number, brandTax: number): Pair {
  const brandGets = wholesale - l.landed;
  const brand_tax = brandTax * Math.max(0, brandGets - brand_costs);
  return {
    materials: l.materials, workers: l.workers, running: l.running, factory_profit: l.factory_profit,
    freight: l.freight, duty: l.duty, fees: l.fees,
    brand_costs, brand_tax, brand_profit: brandGets - brand_costs - brand_tax,
    store_costs, store_profit: paid - wholesale - store_costs,
    discount: list - paid,
    cost: l.cost, factory_price: l.factory_price, landed: l.landed, wholesale, paid, list,
  };
}

/** 3.7: who pays for a rise in landed cost. */
const whoPays = (rise: number, shopperShare: number, factory: number): Pays => {
  const half = ((1 - shopperShare) * rise) / 2;
  return { shopper: shopperShare * rise, brand: half, store: half, factory };
};

interface Once { before: Pair; after: Pair; bill: Bill; pays: Pays; rise: number; rate: { before: Rate; after: Rate } }

/** The whole model, once, for one set of cost numbers. */
function once(s: Settings, n: Numbers): Once {
  const a = toTheStore(s.before, s.price, s.factory_share, n);
  const b = toTheStore(s.after, s.price, s.factory_share, n);
  const rise = b.landed - a.landed;
  const pays = whoPays(rise, s.shopper_share, b.cut - a.cut);

  const wholesale = n.wholesale * s.price;
  const paid = s.price * (1 - n.discount);
  const brandCosts = n.brand_costs * wholesale;
  const storeCosts = n.store_costs * paid;
  const bill = { duty: b.duty + b.fees - a.duty - a.fees, making: b.cost - a.cost, freight: b.freight - a.freight, total: 0 };
  bill.total = bill.duty + bill.making + bill.freight;
  return {
    before: split(a, wholesale, paid, s.price, brandCosts, storeCosts, n.brand_tax),
    after: split(b, wholesale + rise - pays.brand, paid + pays.shopper, s.price + pays.shopper, brandCosts, storeCosts, n.brand_tax),
    bill, pays, rise, rate: { before: a.rate, after: b.rate },
  };
}

const between = (name: string, value: number, low: number, high: number) => {
  if (typeof value !== "number" || !(value >= low && value <= high)) throw new RangeError(`${name} must be from ${low} to ${high}, not ${value}`);
};
const oneOf = (name: string, value: unknown, allowed: readonly unknown[]) => {
  if (!allowed.includes(value)) throw new RangeError(`${name} must be one of ${allowed.join(", ")}, not ${value}`);
};

/** A setting outside its limits is an error, never a guess. */
export function check(s: Settings): void {
  between("price", s.price, 40, 200);
  between("shopper_share", s.shopper_share, 0, 1);
  between("factory_share", s.factory_share, 0, 0.5);
  for (const [when, shoe] of [["before", s.before], ["after", s.after]] as const) {
    oneOf(`${when}.country`, shoe.country, Object.keys(countries));
    oneOf(`${when}.upper`, shoe.upper, ["textile", "plastic", "leather"]);
    oneOf(`${when}.use`, shoe.use, ["sport", "casual"]);
    oneOf(`${when}.band`, shoe.band, [true, false]);
    if (typeof shoe.tariff === "number") between(`${when}.tariff`, shoe.tariff, 0, 200);
    else oneOf(`${when}.tariff`, shoe.tariff, ["2024", "2025-10", "today", "proposed"]);
  }
}

const found = studies.shopper_share.map((x) => x.share);
/** The lowest share that a study found shoppers pay, and the highest that the model allows. */
export const LOWEST_FOUND = Math.min(...found), HIGHEST_FOUND = Math.max(...found);

const acrossStudies = ({ bill, pays, rise }: Pick<Once, "bill" | "pays" | "rise">): Change => ({
  bill, pays,
  pays_low_share: whoPays(rise, LOWEST_FOUND, pays.factory),
  pays_high_share: whoPays(rise, HIGHEST_FOUND, pays.factory),
});

/** The main answer. Fast enough to run while a slider moves. */
export function answer(s: Settings): Answer {
  check(s);
  const { before, after, rate, ...whole } = once(s, middle);
  // the same shoe from the same country with its tariff of 2024, so that only the tariff differs
  const inBetween: Shoe = { ...s.after, tariff: "2024" }, tariffOnly = once({ ...s, before: inBetween }, middle);
  const { paid, landed } = once({ ...s, after: inBetween }, middle).after;
  return { before, after, rate, ...acrossStudies(whole), since_2024: { ...acrossStudies(tariffOnly), percent_markups: (paid / landed) * (after.landed - landed) } };
}

/** The 100th and the 1,900th of 2,000 values, stretched so that the main number is never outside. */
function likely(values: Float64Array, main: number): Range {
  values.sort();
  return { low: Math.min(values[99]!, main), high: Math.max(values[1899]!, main) };
}

/** 3.8: runs the model on 2,000 mixes of the cost numbers, and keeps the 100th and the 1,900th value of everything. */
export function ranges(s: Settings): Ranges {
  check(s);
  const all = mixes().map((n) => once(s, n)), main = once(s, middle);
  const range = <T extends object>(part: (o: Once) => T) =>
    Object.fromEntries(Object.keys(part(main)).map((key) => {
      const value = (o: Once) => part(o)[key as keyof T] as number;
      return [key, likely(Float64Array.from(all, value), value(main))];
    })) as { [K in keyof T]: Range };
  return { before: range((o) => o.before), after: range((o) => o.after), bill: range((o) => o.bill), pays: range((o) => o.pays) };
}

/** The likely range of any sum, such as everything the store gets. Adding up the ranges of its parts would be too wide. */
export function rangeOf(s: Settings, value: (after: Pair, before: Pair) => number): Range {
  check(s);
  const run = (n: Numbers) => {
    const { before, after } = once(s, n);
    return value(after, before);
  };
  return likely(Float64Array.from(mixes(), run), run(middle));
}

/** Where the page starts: a knit running shoe from Vietnam, in 2024 and today. */
export const START: Settings = {
  price: 120,
  before: { country: "VNM", upper: "textile", use: "sport", band: false, tariff: "2024" },
  after: { country: "VNM", upper: "textile", use: "sport", band: false, tariff: "today" },
  shopper_share: 0.7,
  factory_share: 0.05,
};
