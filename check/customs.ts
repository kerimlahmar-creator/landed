// Test 1: does the tariff table give the rate that shoes really paid? The rules are in docs/SPEC.md, section 5.
// This file was finished on made-up records (customs.test.ts) and locked before anyone opened a real one.
//   node check/customs.ts        reads tests/imports.csv and writes tests/results/customs.json
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import table from "../data/duties.json" with { type: "json" };
import { baseRate, rateOn } from "../src/model/tariff.ts";

/** One tariff line, country, rate code and month. `held_back` means that the records hide some of the pairs. */
export interface Row { month: string; line: string; country: string; code: string; pairs: number; value: number; duty: number; held_back: boolean }
/** One line in one country in one month. The three rates are in percent of customs value. */
export interface Case { month: string; line: string; country: string; value: number; duty: number; real: number; table: number; rival: number; moving: boolean }

/** The pass marks, word for word from the rules. */
export const MARKS = { smallest: 100_000, close: 0.5, quiet_share: 0.9, since: "2025-02", middle: 2, better: 0.75 };
/** Under these rate codes the records give a value, but no duty was worked out. */
const NO_DUTY = new Set(["70", "79"]);
const seaDays = table.sea_days as unknown as Record<string, [number, number]>;
const congress = table.cut_by_congress;

const DAY = 86_400_000, names = new Map<number, string>();
function day(n: number): string {
  let name = names.get(n);
  if (!name) names.set(n, (name = new Date(n * DAY).toISOString().slice(0, 10)));
  return name;
}

/** What the table expects for a month: the plain average over every day of entry and every length of trip. */
export function predict(line: string, country: string, month: string, worth: number): Pick<Case, "table" | "rival" | "moving"> {
  const start = new Date(`${month}-01T00:00:00Z`), from = start.getTime() / DAY, to = start.setUTCMonth(start.getUTCMonth() + 1) / DAY;
  const [shortest, longest] = seaDays[country]!;
  let sum = 0, n = 0, low = Infinity, high = -Infinity;
  for (let entered = from; entered < to; entered++)
    for (let trip = shortest; trip <= longest; trip++) {
      const rate = 100 * rateOn(line, country, worth, day(entered), day(entered - trip)).whole;
      sum += rate; n++;
      if (rate < low) low = rate;
      if (rate > high) high = rate;
    }
  return { table: sum / n, moving: high - low > 1e-9, rival: 100 * rateOn(line, country, worth, `${month}-15`, `${month}-15`).whole };
}

/** Puts the records together into cases, and keeps count of what is left out. */
export function sift(rows: Row[]) {
  const left_out = { no_duty: { cases: 0, value: 0 }, small: { cases: 0, value: 0 }, held_back: { cases: 0, value: 0 } };
  const sums = new Map<string, Row>();
  for (const r of rows) {
    if (NO_DUTY.has(r.code)) { left_out.no_duty.cases++; left_out.no_duty.value += r.value; continue; }
    const key = `${r.month} ${r.line} ${r.country}`, s = sums.get(key);
    if (s) { s.pairs += r.pairs; s.value += r.value; s.duty += r.duty; s.held_back ||= r.held_back; }
    else sums.set(key, { ...r });
  }
  const cases: Case[] = [], by_congress: Case[] = [];
  const out = (which: keyof typeof left_out, s: Row) => { left_out[which].cases++; left_out[which].value += s.value; };
  for (const s of sums.values()) {
    if (s.value < MARKS.smallest) { out("small", s); continue; }
    const cents = baseRate(s.line).cents > 0;
    if (cents && (s.held_back || s.pairs === 0)) { out("held_back", s); continue; }
    // Without a duty in cents, the worth of a pair makes no difference.
    const worth = cents ? s.value / s.pairs : 1;
    const c = { month: s.month, line: s.line, country: s.country, value: s.value, duty: s.duty, real: (100 * s.duty) / s.value, ...predict(s.line, s.country, s.month, worth) };
    const cut = congress.lines.includes(s.line) && s.month >= congress.first.slice(0, 7) && s.month <= congress.last.slice(0, 7);
    (cut ? by_congress : cases).push(c);
  }
  return { cases, by_congress, left_out };
}

const total = (list: Case[], of: (c: Case) => number) => list.reduce((sum, c) => sum + of(c), 0);
const miss = (c: Case) => Math.abs(c.real - c.table), rivalMiss = (c: Case) => Math.abs(c.real - c.rival);
export function middle(list: number[]): number {
  const s = [...list].sort((a, b) => a - b), h = s.length >> 1;
  return s.length === 0 ? NaN : s.length % 2 ? s[h]! : (s[h - 1]! + s[h]!) / 2;
}
const share = (list: Case[]) => list.filter((c) => miss(c) <= MARKS.close).length / list.length;

function groups(list: Case[], key: (c: Case) => string) {
  const map = new Map<string, Case[]>();
  for (const c of list) map.set(key(c), [...(map.get(key(c)) ?? []), c]);
  return [...map].sort(([a], [b]) => (a < b ? -1 : 1));
}
const quietly = (list: Case[]) => ({ cases: list.length, value: total(list, (c) => c.value), close: share(list), middle: middle(list.map(miss)) });
const moving = (list: Case[]) => ({
  cases: list.length, value: total(list, (c) => c.value), middle: middle(list.map(miss)), rival: middle(list.map(rivalMiss)),
  /** Above zero: customs charged more than the table expects. */
  lean: middle(list.map((c) => c.real - c.table)),
});

export function score(rows: Row[]) {
  const { cases, by_congress, left_out } = sift(rows);
  const quiet = cases.filter((c) => !c.moving), all = cases.filter((c) => c.moving), judged = all.filter((c) => c.month >= MARKS.since);
  const got = { quiet_share: share(quiet), middle: middle(judged.map(miss)), rival: middle(judged.map(rivalMiss)) };
  const marks = {
    quiet: got.quiet_share >= MARKS.quiet_share,
    moving: got.middle <= MARKS.middle,
    rival: got.middle <= MARKS.better * got.rival,
  };
  const off = groups(quiet.filter((c) => miss(c) > MARKS.close), (c) => `${c.line} ${c.country} ${c.month.slice(0, 4)}`);
  return {
    pass: marks.quiet && marks.moving && marks.rival, marks, got,
    months: [cases.map((c) => c.month).sort()[0], cases.map((c) => c.month).sort().at(-1)],
    cases: { quiet: quiet.length, moving: judged.length, moving_before: all.length - judged.length },
    value: total(cases, (c) => c.value), left_out, by_congress: quietly(by_congress),
    by_country: groups(cases, (c) => c.country).map(([country, list]) => ({ country, quiet: quietly(list.filter((c) => !c.moving)), moving: moving(list.filter((c) => c.moving && c.month >= MARKS.since)) })),
    by_year: groups(cases, (c) => c.month.slice(0, 4)).map(([year, list]) => ({ year, quiet: quietly(list.filter((c) => !c.moving)), value: total(list, (c) => c.value), charged: total(list, (c) => c.duty), table: total(list, (c) => (c.value * c.table) / 100) })),
    by_month: groups(judged, (c) => c.month).map(([month, list]) => ({ month, ...moving(list) })),
    /** Quiet cases that missed, one row for each line, country and year, the most valuable first. */
    misses: off
      .map(([key, list]) => { const [line, country, year] = key.split(" "), value = total(list, (c) => c.value); return { line, country, year, months: list.length, value, real: (100 * total(list, (c) => c.duty)) / value, table: total(list, (c) => c.table * c.value) / value }; })
      .sort((a, b) => b.value - a.value),
  };
}

export function read(csv: string): Row[] {
  const [head, ...lines] = csv.trim().split("\n");
  if (head !== "month,line,country,code,pairs,value,duty,held_back") throw new Error(`Unexpected columns: ${head}`);
  return lines.map((l) => {
    const [month, line, country, code, pairs, value, duty, held] = l.split(",") as [string, string, string, string, string, string, string, string];
    return { month, line, country, code, pairs: Number(pairs), value: Number(value), duty: Number(duty), held_back: held === "1" };
  });
}

if (import.meta.main) {
  const root = join(import.meta.dirname, "..");
  const result = score(read(readFileSync(join(root, "tests/imports.csv"), "utf8")));
  mkdirSync(join(root, "tests/results"), { recursive: true });
  writeFileSync(join(root, "tests/results/customs.json"), JSON.stringify(result, null, 1) + "\n");
  console.log(`Test 1: ${result.pass ? "passed" : "missed"}`, result.marks, result.got);
}
