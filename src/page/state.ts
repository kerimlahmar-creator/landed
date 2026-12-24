// What the visitor chose. All of it sits in the address, but only what differs from the page as it opens.
import { START } from "../model/model.ts";
import type { Country, Settings, Tariff, Upper, Use } from "../model/types.ts";

export type Day = Exclude<Tariff, number> | "own";
export interface Choice {
  price: number;
  country: Country;
  upper: Upper;
  use: Use;
  band: boolean;
  day: Day;
  /** The visitor's own tariff, in points on top of the base rate. */
  own: number;
  /** Percent of the rise that the shopper pays, and of the tariff that the factory absorbs. */
  shopper: number;
  factory: number;
  /** How far the shoe is turned, in degrees. */
  turn: number;
}

export const COUNTRIES: { id: Country; name: string }[] = [
  { id: "VNM", name: "Vietnam" }, { id: "CHN", name: "China" }, { id: "IDN", name: "Indonesia" }, { id: "KHM", name: "Cambodia" }, { id: "IND", name: "India" },
];
export const UPPERS: { id: Upper; name: string }[] = [{ id: "textile", name: "Knit" }, { id: "plastic", name: "Plastic" }, { id: "leather", name: "Leather" }];
export const USES: { id: Use; name: string }[] = [{ id: "sport", name: "Sport" }, { id: "casual", name: "Everyday" }];
export const BANDS = [{ id: false, name: "only at the sole" }, { id: true, name: "up the side" }];
export const DAYS: { id: Day; name: string }[] = [{ id: "2024", name: "2024" }, { id: "2025-10", name: "Oct 2025" }, { id: "today", name: "Today" }, { id: "proposed", name: "Proposed" }, { id: "own", name: "Your own" }];

export const OPENS: Choice = {
  price: START.price, country: START.after.country, upper: START.after.upper, use: START.after.use, band: START.after.band,
  day: "today", own: 50, shopper: START.shopper_share * 100, factory: START.factory_share * 100, turn: 0,
};
export const LIMITS = { price: [40, 200], own: [0, 200], shopper: [0, 100], factory: [0, 50] } as const;

const oneOf = <T>(list: { id: T }[]) => (v: string) => list.find((x) => String(x.id) === v)?.id;
const number = ([low, high]: readonly [number, number]) => (v: string) => (v !== "" && Number.isFinite(+v) ? Math.min(high, Math.max(low, Math.round(+v))) : undefined);
const flag = (v: string) => (v === "1" ? true : v === "0" ? false : undefined);
const READ: { [K in keyof Choice]: [string, (v: string) => Choice[K] | undefined] } = {
  price: ["price", number(LIMITS.price)], country: ["country", oneOf(COUNTRIES)], upper: ["upper", oneOf(UPPERS)], use: ["use", oneOf(USES)], band: ["band", flag],
  day: ["tariff", oneOf(DAYS)], own: ["own", number(LIMITS.own)], shopper: ["shopper", number(LIMITS.shopper)], factory: ["factory", number(LIMITS.factory)],
  turn: ["turn", number([-180, 180])],
};
const keys = Object.keys(READ) as (keyof Choice)[];

export function readAddress(): Choice {
  const q = new URLSearchParams(location.search);
  const found = keys.map((k) => [k, q.has(READ[k][0]) ? READ[k][1](q.get(READ[k][0])!) : undefined] as const).filter(([, v]) => v !== undefined);
  return { ...OPENS, ...Object.fromEntries(found) };
}

export function writeAddress(c: Choice): void {
  const q = new URLSearchParams();
  for (const k of keys) {
    if (k === "own" ? c.day !== "own" : c[k] === OPENS[k]) continue;
    const v = c[k];
    q.set(READ[k][0], typeof v === "boolean" ? (v ? "1" : "0") : String(typeof v === "number" ? Math.round(v) : v));
  }
  history.replaceState(null, "", `${location.pathname}${q.size ? `?${q}` : ""}${location.hash}`);
}

/** The pair before is always the knit running shoe from Vietnam in 2024. The pair after is the visitor's. */
export const toSettings = (c: Choice): Settings => ({
  price: c.price,
  before: START.before,
  after: { country: c.country, upper: c.upper, use: c.use, band: c.band, tariff: c.day === "own" ? c.own : c.day },
  shopper_share: c.shopper / 100,
  factory_share: c.factory / 100,
});

/** True if only the tariff differs from the pair before. The law asks about use only for textile, and about rubber only for plastic. */
export const samePair = (c: Choice) => c.country === START.before.country && c.upper === START.before.upper && c.use === START.before.use;

/** One place for the choice. Whoever draws something listens to it. */
export interface Store {
  readonly now: Choice;
  set(part: Partial<Choice>): void;
  listen(hear: (now: Choice, before: Choice) => void): void;
}
export function makeStore(first: Choice): Store {
  let now = first;
  const all: ((now: Choice, before: Choice) => void)[] = [];
  return {
    get now() { return now; },
    set(part) {
      const before = now, next = { ...now, ...part };
      if (keys.every((k) => next[k] === before[k])) return;
      now = next;
      for (const hear of all) hear(now, before);
    },
    listen: (hear) => void all.push(hear),
  };
}
