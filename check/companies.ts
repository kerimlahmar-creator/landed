// Test 3: do the split and the tariff table give the right size of the bill for a whole company?
// The rules are in docs/SPEC.md, section 5. Finished on made-up companies (companies.test.ts) and locked,
// with all inputs committed, before anyone opened a company's own figure.
//   node check/companies.ts --predict   shows the bills without the companies' figures
//   node check/companies.ts             reads tests/company-inputs.csv and tests/company-figures.csv, writes tests/results/companies.json
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import table from "../data/duties.json" with { type: "json" };
import { rateOn } from "../src/model/tariff.ts";
import { number, parse } from "./csv.ts";
import { middle, read, type Row } from "./customs.ts";

/** What the prediction needs. Money in whole units of the report's currency. */
export interface Company {
  company: string;
  /** "yes", "shown" (Nike, whose figure was partly known) or "no", with the reason. */
  counts: string;
  why_not: string;
  period: string; start: string; end: string;
  /** Of the sales in the period, and of a figure in money. */
  currency: string;
  /** Sales in the period: in the US (or what `covers` says), and of the whole company. */
  us_sales: number | null; covers: string; all_sales: number | null;
  /** The last full year before February 2025: sales, cost of sales, stock at its end. */
  year_sales: number; year_cost: number; year_stock: number;
  /** The company's own shares of where its goods come from, or empty if it gives none. */
  shares: Record<string, number>;
}
/** The company's own figure: money, or points of the whole company's margin. */
export interface Stated { company: string; figure: number; unit: "money" | "points"; url: string }

/** The pass marks, word for word from the rules. */
export const MARKS = { hit: [2 / 3, 3 / 2], hits: 2 / 3, middle: [0.75, 1.33], fewest: 5 } as const;
/** The line of the pair at the start, and its customs value as a share of what it has cost at the store's door. */
export const LINE = "6404.11.90", LANDED = 0.8125;

const DAY = 86_400_000, iso = (n: number) => new Date(n * DAY).toISOString().slice(0, 10), days = (d: string) => Date.parse(`${d}T00:00:00Z`) / DAY;
const seaDays = table.sea_days as unknown as Record<string, [number, number]>;
/** Extra duties that began before 2025 were already in the old costs. */
const OLD = new Set(table.extras.filter((x) => x.first < "2025").map((x) => x.name));

const known = new Map<string, number>();
/** The extra duties that began in 2025 or later, in percent, for goods entered on a day: the average over every length of trip. */
export function newDuties(country: string, entered: number): number {
  const key = `${country} ${entered}`;
  let rate = known.get(key);
  if (rate === undefined) {
    const [shortest, longest] = seaDays[country]!;
    let sum = 0;
    for (let trip = shortest; trip <= longest; trip++)
      for (const x of rateOn(LINE, country, 1, iso(entered), iso(entered - trip)).extras) if (!OLD.has(x.name)) sum += x.percent;
    known.set(key, (rate = sum / (longest - shortest + 1)));
  }
  return rate;
}

/** The EU has one tariff deal for all its members, and Italy's rows hold it. */
const EU = new Set(["DEU", "PRT", "ESP", "FRA", "AUT", "POL", "ROU", "SVK", "HUN", "BGR", "HRV", "SVN", "CZE", "NLD", "BEL"]);
/** Weights of the countries that the tariff table covers. They add up to 1. */
export function weigh(shares: Record<string, number>): Record<string, number> {
  const inside: Record<string, number> = {};
  for (const [c, s] of Object.entries(shares)) {
    const row = EU.has(c) ? "ITA" : c;
    if (row in seaDays && s > 0) inside[row] = (inside[row] ?? 0) + s;
  }
  const sum = Object.values(inside).reduce((n, s) => n + s, 0);
  return Object.fromEntries(Object.entries(inside).map(([c, s]) => [c, s / sum]));
}
/** US imports of shoes in 2024 by country, for companies that give no shares of their own. */
export function imports2024(rows: Row[]): Record<string, number> {
  const sums: Record<string, number> = {};
  for (const r of rows) if (r.month.startsWith("2024")) sums[r.country] = (sums[r.country] ?? 0) + r.value;
  return weigh(sums);
}

/** The bill that the model expects, in the report's currency. */
export function predict(c: Company, elsewhere: Record<string, number>) {
  const own = weigh(c.shares), given = Object.keys(own).length > 0, weights = given ? own : elsewhere;
  const days_of_stock = Math.round((365 * c.year_stock) / c.year_cost), from = days(c.start), to = days(c.end);
  let extra = 0;
  for (const [country, weight] of Object.entries(weights)) {
    let sum = 0;
    for (let sold = from; sold <= to; sold++) sum += newDuties(country, sold - days_of_stock);
    extra += (weight * sum) / (to - from + 1);
  }
  const cost_share = c.year_cost / c.year_sales;
  return { days_of_stock, cost_share, extra, own_countries: given, weights, bill: (c.us_sales! * cost_share * LANDED * extra) / 100, rival: (c.us_sales! * extra) / 100 };
}

export function score(companies: Company[], figures: Stated[], elsewhere: Record<string, number>) {
  const stated = new Map(figures.map((f) => [f.company, f])), left_out: { company: string; why: string }[] = [];
  const rows = companies.flatMap((c) => {
    if (c.counts === "no") { left_out.push({ company: c.company, why: c.why_not }); return []; }
    if (c.counts !== "yes" && c.counts !== "shown") throw new Error(`${c.company}: counts is "${c.counts}"`);
    if (c.us_sales === null) { left_out.push({ company: c.company, why: "the report doesn't give US sales" }); return []; }
    const f = stated.get(c.company);
    if (!f) throw new Error(`${c.company}: no figure`);
    if (f.unit === "points" && c.all_sales === null) throw new Error(`${c.company}: points of margin, but no sales of the whole company`);
    const p = predict(c, elsewhere), said = f.unit === "points" ? (f.figure / 100) * c.all_sales! : f.figure, ratio = p.bill / said;
    return [{ company: c.company, counted: c.counts === "yes", period: c.period, start: c.start, end: c.end, currency: c.currency, covers: c.covers, us_sales: c.us_sales, ...p, said, figure: f.figure, unit: f.unit, url: f.url, ratio, hit: ratio >= MARKS.hit[0] && ratio <= MARKS.hit[1], rival_ratio: p.rival / said }];
  });
  const counted = rows.filter((r) => r.counted), ratios = counted.map((r) => r.ratio), rivals = counted.map((r) => r.rival_ratio);
  const inside = (r: number) => r >= MARKS.hit[0] && r <= MARKS.hit[1];
  const judge = (list: number[]) => ({ hits: list.filter(inside).length, middle: middle(list) });
  const fits = (j: { hits: number; middle: number }) => j.hits / counted.length >= MARKS.hits - 1e-9 && j.middle >= MARKS.middle[0] && j.middle <= MARKS.middle[1];
  const all = judge(ratios), rival = judge(rivals);
  return {
    verdict: counted.length < MARKS.fewest ? "can't tell" : fits(all) ? "passed" : "missed",
    counted: counted.length, ...all, rival: { ...rival, would_pass: counted.length >= MARKS.fewest && fits(rival) },
    companies: rows.sort((a, b) => Number(b.counted) - Number(a.counted) || a.ratio - b.ratio), left_out,
  };
}

/** "VNM 45; CHN 20" becomes { VNM: 45, CHN: 20 }. */
export const readShares = (text: string): Record<string, number> =>
  Object.fromEntries(text.split(";").filter((s) => s.trim()).map((s) => { const [c, n] = s.trim().split(/\s+/); return [c!, number(n)!]; }));
export const readCompanies = (csv: string): Company[] =>
  parse(csv).map((r) => {
    const need = (key: string) => { const n = number(r[key]); if (n === null && r.counts !== "no") throw new Error(`${r.company}: ${key} is empty`); return n ?? 0; };
    return {
      company: r.company!, counts: r.counts!, why_not: r.why_not!, period: r.period!, start: r.period_start!, end: r.period_end!, currency: r.currency!,
      us_sales: number(r.us_sales), covers: r.us_covers!, all_sales: number(r.all_sales), year_sales: need("year_sales"), year_cost: need("year_cost"), year_stock: need("year_stock"), shares: readShares(r.shares!),
    };
  });
export const readStated = (csv: string): Stated[] =>
  parse(csv).map((r) => {
    if (r.unit !== "money" && r.unit !== "points") throw new Error(`${r.company}: unit is "${r.unit}"`);
    return { company: r.company!, figure: number(r.figure)!, unit: r.unit, url: r.url! };
  });

if (import.meta.main) {
  const root = join(import.meta.dirname, ".."), file = (n: string) => readFileSync(join(root, "tests", n), "utf8");
  const companies = readCompanies(file("company-inputs.csv")), elsewhere = imports2024(read(file("imports.csv")));
  if (process.argv.includes("--predict")) {
    for (const c of companies) if (c.counts !== "no" && c.us_sales !== null) { const p = predict(c, elsewhere); console.log(c.company, c.period, `${p.days_of_stock} days of stock, cost of sales ${(100 * p.cost_share).toFixed(1)}%, new duties ${p.extra.toFixed(1)}%, bill ${c.currency} ${(p.bill / 1e6).toFixed(1)} million`, p.weights); }
  } else {
    const result = score(companies, readStated(file("company-figures.csv")), elsewhere);
    mkdirSync(join(root, "tests/results"), { recursive: true });
    writeFileSync(join(root, "tests/results/companies.json"), JSON.stringify(result, null, 1) + "\n");
    console.log(`Test 3: ${result.verdict}`, `${result.hits} of ${result.counted} hits, middle ${result.middle.toFixed(2)}`, "the rival:", result.rival);
  }
}
