// Which tariff line a sneaker falls on, and what the duty is on a given day. docs/SPEC.md, 3.1 and 3.2.
import table from "../../data/duties.json" with { type: "json" };
import type { Country, ExtraDuty, Rate, Shoe, Tariff } from "./types.ts";

type How = "add" | "raise_to";
interface Line { line: string; percent: number; cents: number }
interface Extra {
  country: string;
  name: string;
  lines: "all" | string[];
  percent: number;
  how: How;
  first: string;
  last: string | null;
  at_sea: { loaded_before: string; entered_before: string; percent: number; how?: How }[];
}

const lines = new Map((table.lines as Line[]).map((l) => [l.line, l]));
const extras = table.extras as Extra[];
const settings: Record<string, string> = table.settings;
const proposed = table.proposed as { replaces: string; percent: Record<string, number> };

/** The two port fees, as a share of customs value. Goods of the least-developed countries owe only the one for the harbor. */
export const portFees = (country: Country) => ((table.no_processing_fee.includes(country) ? 0 : table.port_fees_percent.processing) + table.port_fees_percent.harbor) / 100;

export function baseRate(line: string): Line {
  const found = lines.get(line);
  if (!found) throw new RangeError(`Unknown tariff line: ${line}`);
  return found;
}

/** The value steps of the cheaper lines: over $12, over $6.50, over $3, and $3 or less. */
const step = (value: number) => (value > 12 ? 0 : value > 6.5 ? 1 : value > 3 ? 2 : 3);
const PLASTIC_WITH_BAND = ["6402.99.90", "6402.99.80", "6402.99.79", "6402.99.69"] as const;
const TEXTILE_SPORT = ["6404.11.90", "6404.11.89", "6404.11.79", "6404.11.59"] as const;
const TEXTILE_CASUAL = ["6404.19.90", "6404.19.89", "6404.19.79", "6404.19.59"] as const;

export function pickLine(shoe: Pick<Shoe, "upper" | "use" | "band">, value: number): string {
  if (shoe.upper === "leather") return "6403.99.60";
  if (shoe.upper === "plastic") return shoe.band ? PLASTIC_WITH_BAND[step(value)] : "6402.99.31";
  return (shoe.use === "sport" ? TEXTILE_SPORT : TEXTILE_CASUAL)[step(value)];
}

/** The extra duties on one line from one country, for goods entered and loaded on these days (YYYY-MM-DD). */
function extrasOn(line: string, country: string, entered: string, loaded: string) {
  const found: { name: string; percent: number; how: How }[] = [];
  for (const x of extras) {
    if (x.country !== country || (x.lines !== "all" && !x.lines.includes(line))) continue;
    if (entered < x.first || (x.last !== null && entered > x.last)) continue;
    // Goods that were already at sea often kept an older rate. The rule with the earliest loading day wins.
    const rule = x.at_sea
      .filter((r) => loaded < r.loaded_before && entered < r.entered_before)
      .sort((a, b) => (a.loaded_before < b.loaded_before ? -1 : 1))[0];
    found.push({ name: x.name, percent: rule?.percent ?? x.percent, how: rule?.how ?? x.how });
  }
  return found;
}

function rateFrom(line: string, value: number, found: { name: string; percent: number; how: How }[]): Rate {
  const { percent, cents } = baseRate(line);
  const base = percent + cents / value; // cents / dollars = percent
  const added: ExtraDuty[] = found.map((x) => ({ name: x.name, percent: x.how === "add" ? x.percent : Math.max(0, x.percent - base) }));
  const rate = { line, base_percent: percent, base_cents: cents, extras: added, whole: 0 };
  rate.whole = dutyOn(value, rate) / value;
  return rate;
}

/** The duty in dollars on a pair with this customs value. All percentages are taken on the value, so they add up. */
export function dutyOn(value: number, rate: Pick<Rate, "base_percent" | "base_cents" | "extras">): number {
  let percent = rate.base_percent;
  for (const x of rate.extras) percent += x.percent;
  return (value * percent) / 100 + rate.base_cents / 100;
}

/** The rate on one day, for goods loaded on another. */
export const rateOn = (line: string, country: string, value: number, entered: string, loaded = entered): Rate =>
  rateFrom(line, value, extrasOn(line, country, entered, loaded));

const remembered = new Map<string, ReturnType<typeof extrasOn>>();

/** The rate for one of the visitor's tariff settings. */
export function rateFor(tariff: Tariff, line: string, country: Country, value: number): Rate {
  if (typeof tariff === "number") return rateFrom(line, value, [{ name: "Your own number", percent: tariff, how: "add" }]);
  const key = `${tariff} ${line} ${country}`;
  let found = remembered.get(key);
  if (!found) {
    const day = settings[tariff === "proposed" ? "today" : tariff];
    if (!day) throw new RangeError(`Unknown tariff setting: ${tariff}`);
    found = extrasOn(line, country, day, day);
    if (tariff === "proposed")
      found = found.map((x) => (x.name === proposed.replaces ? { ...x, name: "Proposed duty (Section 301)", percent: proposed.percent[country]! } : x));
    remembered.set(key, found);
  }
  return rateFrom(line, value, found);
}
