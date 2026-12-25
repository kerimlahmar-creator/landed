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
}

export const COUNTRIES: { id: Country; name: string }[] = [
  { id: "VNM", name: "Vietnam" }, { id: "CHN", name: "China" }, { id: "IDN", name: "Indonesia" }, { id: "KHM", name: "Cambodia" }, { id: "IND", name: "India" },
];
export const UPPERS: { id: Upper; name: string }[] = [{ id: "textile", name: "Knit" }, { id: "plastic", name: "Plastic" }, { id: "leather", name: "Leather" }];
// The law sorts shoes, and the tariff follows. It asks what a shoe is, not what somebody does in it. The common kind comes first.
export const USES: { id: Use; name: string }[] = [{ id: "sport", name: "a sneaker" }, { id: "casual", name: "another shoe" }];
export const BANDS = [{ id: true, name: "an ordinary one" }, { id: false, name: "nearly all plastic" }];
export const DAYS: { id: Day; name: string }[] = [{ id: "2024", name: "2024" }, { id: "2025-10", name: "Oct 2025" }, { id: "today", name: "Dec 2026" }, { id: "proposed", name: "Proposed" }, { id: "own", name: "Your own" }];

export const OPENS: Choice = {
  price: START.price, country: START.after.country, upper: START.after.upper, use: START.after.use,
  band: true, // counts only for plastic, and most plastic sneakers have it
  day: "today", own: 50, shopper: START.shopper_share * 100, factory: START.factory_share * 100,
};
/** The cheapest and the dearest shoe, and so on. A number outside is cut to fit, and the page says so. */
export const LIMITS = { price: [40, 250], own: [0, 200], shopper: [0, 100], factory: [0, 50] } as const;

const oneOf = <T>(list: { id: T }[]) => (v: string) => list.find((x) => String(x.id) === v)?.id;
/** Whole dollars and percents. Only a tariff of one's own has tenths, because some base rates do. */
export const fit = (id: keyof typeof LIMITS, v: number) => { const by = id === "own" ? 10 : 1; return Math.min(LIMITS[id][1], Math.max(LIMITS[id][0], Math.round(v * by) / by)); };
const number = (id: keyof typeof LIMITS) => (v: string) => (v.trim() !== "" && Number.isFinite(+v) ? fit(id, +v) : undefined);
const flag = (v: string) => (v === "1" ? true : v === "0" ? false : undefined);
const READ: { [K in keyof Choice]: [string, (v: string) => Choice[K] | undefined] } = {
  price: ["price", number("price")], country: ["country", oneOf(COUNTRIES)], upper: ["upper", oneOf(UPPERS)], use: ["use", oneOf(USES)], band: ["band", flag],
  day: ["tariff", oneOf(DAYS)], own: ["own", number("own")], shopper: ["shopper", number("shopper")], factory: ["factory", number("factory")],
};
const keys = Object.keys(READ) as (keyof Choice)[];

export function readAddress(search = location.search): Choice {
  const q = new URLSearchParams(search);
  const found = keys.map((k) => [k, q.has(READ[k][0]) ? READ[k][1](q.get(READ[k][0])!) : undefined] as const).filter(([, v]) => v !== undefined);
  return { ...OPENS, ...Object.fromEntries(found) };
}

const UNIT: Record<keyof typeof LIMITS, [what: string, before: string, after: string]> = { price: ["a list price of", "$", ""], own: ["a tariff of", "", "%"], shopper: ["a shoppers’ part of", "", "%"], factory: ["a factory’s part of", "", "%"] };
const inWords = (id: keyof typeof LIMITS, n: number) => `${n < 0 ? "−" : ""}${UNIT[id][1]}${Math.abs(+n.toFixed(1)).toLocaleString("en-US")}${UNIT[id][2]}`;
/** What to say about a number that this page can't show. base: what stands under a tariff of one's own, so that the page speaks of the whole rate everywhere. */
export function outside(id: keyof typeof LIMITS, asked: number, base = 0): string | null {
  const [low, high] = LIMITS[id], say = (n: number) => inWords(id, n + base);
  if (asked >= low - 0.5 && asked <= high + 0.5) return null;
  return id === "own" && asked < low ? `This pair pays ${say(low)} without any new tariff, so this page starts there.` : `This page goes from ${say(low)} to ${say(high)}, so it shows ${say(fit(id, asked))}.`;
}
const CALLED: Record<keyof Choice, string> = { price: "a price", country: "a country", upper: "a material", use: "a kind of shoe", band: "a kind of plastic shoe", day: "a tariff", own: "a tariff", shopper: "a shoppers’ part", factory: "a factory’s part" };
/** Everything that the address asks for and the page can't show. */
export function outsideOfAddress(search = location.search, base = 0): string[] {
  const q = new URLSearchParams(search), own = q.get(READ.day[0]) === "own";
  return keys.flatMap((k) => {
    const v = q.get(READ[k][0]);
    if (!v?.trim() || (k === "own" && !own)) return []; // without tariff=own the number isn't used
    if (READ[k][1](v) === undefined) return `This link asks for “${v.slice(0, 20)}” as ${CALLED[k]}, and this page doesn’t have that.`;
    if (!(k in LIMITS)) return [];
    const id = k as keyof typeof LIMITS, under = id === "own" ? base : 0, says = outside(id, +v, under);
    return says ? `This link asks for ${UNIT[id][0]} ${inWords(id, +v + under)}. ${says}` : [];
  });
}

/** What stands behind the ? in the address. */
export function toAddress(c: Choice): string {
  const q = new URLSearchParams();
  for (const k of keys) {
    if (k === "own" ? c.day !== "own" : c[k] === OPENS[k]) continue;
    const v = c[k];
    q.set(READ[k][0], typeof v === "boolean" ? (v ? "1" : "0") : String(v));
  }
  return q.size ? `?${q}` : "";
}
export const writeAddress = (c: Choice): void => history.replaceState(null, "", `${location.pathname}${toAddress(c)}${location.hash}`);

/** The pair is compared with itself in 2024: the same shoe from the same country, at the list price that the visitor set. So only the tariff differs. */
export const toSettings = (c: Choice): Settings => {
  const shoe = { country: c.country, upper: c.upper, use: c.use, band: c.band };
  return { price: c.price, before: { ...shoe, tariff: "2024" }, after: { ...shoe, tariff: c.day === "own" ? c.own : c.day }, shopper_share: c.shopper / 100, factory_share: c.factory / 100 };
};

/** What the visitor changed, in words. */
export function changes(c: Choice): string[] {
  const is = (...list: (keyof Choice)[]) => list.some((k) => c[k] !== OPENS[k]);
  return [is("price") && "the price", is("country") && "the country", is("upper", "use", "band") && "the shoe", is("day") && "the tariff", is("shopper", "factory") && "who pays"].filter((x) => x !== false);
}

/** Windows that get the list under the shoe and not beside it: phones, upright tablets, and any window that is taller than wide. The same words as in page.css. */
export const NARROW = "(max-width: 880px), (max-aspect-ratio: 1/1)";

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
