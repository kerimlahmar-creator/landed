// Invented ships, to try the customs check itself: a right table has to pass, and wrong ones must not.
import table from "../data/duties.json" with { type: "json" };
import { rateOn } from "../src/model/tariff.ts";
import type { Row } from "./customs.ts";

const DAY = 86_400_000, iso = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
const seaDays = table.sea_days as unknown as Record<string, [number, number]>;
const LINES = ["6404.11.90", "6404.11.89", "6404.19.90", "6404.19.39", "6402.99.31", "6402.99.90", "6402.91.90", "6403.99.60", "6403.99.90", "6403.91.60", "6404.11.20", "6402.99.80"];
export type World = (line: string, country: string, worth: number, entered: number, loaded: number) => number;
export const asTheTable: World = (line, country, worth, entered, loaded) => rateOn(line, country, worth, iso(entered), iso(loaded)).whole;

/** Months of invented ships. Each comes in on some day, after some trip, and customs charges what `world` says. */
export function ships(world: World, first = 2023): Row[] {
  let seed = 7;
  const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), between = (a: number, b: number) => a + Math.floor(random() * (b - a + 1));
  const rows: Row[] = [];
  for (let year = first; year <= 2026; year++) for (let m = 1; m <= (year === 2026 ? 10 : 12); m++) {
    const from = Date.UTC(year, m - 1, 1) / DAY, days = Date.UTC(year, m, 1) / DAY - from, month = `${year}-${String(m).padStart(2, "0")}`;
    for (const line of LINES) for (const country of Object.keys(seaDays)) {
      const cheap = line.endsWith("80") || line.endsWith("89"), sum: Record<string, Row> = {};
      for (let i = between(3, 25); i > 0; i--) {
        const entered = from + between(0, days - 1), trip = between(...seaDays[country]!), pairs = between(1000, 20000), worth = cheap ? 7 + 4 * random() : 13 + 30 * random();
        const odd = random(), code = odd < 0.02 ? "79" : odd < 0.025 ? "10" : "69";
        const row = (sum[code] ??= { month, line, country, code, pairs: 0, value: 0, duty: 0, held_back: false });
        row.pairs += pairs; row.value += pairs * worth;
        if (code === "69") row.duty += pairs * worth * world(line, country, worth, entered, entered - trip);
      }
      rows.push(...Object.values(sum));
    }
  }
  return rows;
}
