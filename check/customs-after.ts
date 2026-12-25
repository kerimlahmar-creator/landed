// Looked at after test 1 had run, to understand its misses. It judges nothing and changes nothing.
//   node check/customs-after.ts        reads tests/imports.csv and writes tests/results/customs-after.json
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { answer, START } from "../src/model/model.ts";
import { rateOn } from "../src/model/tariff.ts";
import { MARKS, read, sift, type Case, type Row } from "./customs.ts";

/** Rows that paid an extra duty have this rate code in the records. Rows with only the base duty have 61. */
const EXTRA = "69", BASE = "61";
const key = (r: { month: string; line: string; country: string }) => `${r.month} ${r.line} ${r.country}`;

const off = (c: Case) => Math.abs(c.real - c.table) > MARKS.close;
const worth = (list: Case[]) => list.reduce((sum, c) => sum + c.value, 0);

export function after(rows: Row[]) {
  const extra = new Map<string, { value: number; duty: number; base: number }>();
  for (const r of rows) {
    const s = extra.get(key(r)) ?? { value: 0, duty: 0, base: 0 };
    if (r.code === EXTRA) { s.value += r.value; s.duty += r.duty; }
    if (r.code === BASE) s.base += r.value;
    extra.set(key(r), s);
  }
  const { cases } = sift(rows), quiet = cases.filter((c) => !c.moving);
  /** Is the table right for the shoes that did pay an extra duty? */
  const rightForExtra = (c: Case) => { const s = extra.get(key(c))!; return s.value > 0 && Math.abs((100 * s.duty) / s.value - c.table) <= MARKS.close; };

  function look(list: Case[]) {
    const misses = list.filter(off);
    return {
      quiet: list.length, off: misses.length,
      table_too_high: misses.filter((c) => c.table > c.real).length,
      right_for_extra: misses.filter(rightForExtra).length,
      base_only_worth: misses.reduce((sum, c) => sum + extra.get(key(c))!.base, 0) / worth(misses),
      within_1: list.filter((c) => Math.abs(c.real - c.table) <= 1).length / list.length,
      within_2: list.filter((c) => Math.abs(c.real - c.table) <= 2).length / list.length,
    };
  }
  const of = (year: string) => quiet.filter((c) => c.month.startsWith(year)), years = [...new Set(quiet.map((c) => c.month.slice(0, 4)))].sort();
  /** The test counts each case once, however many shoes came in. This counts dollars. */
  const byValue = (list: Case[]) => worth(list.filter((c) => !off(c))) / worth(list);
  /** Without an extra duty the rate is just the one in the law, and that is easy to get right. So how does the table do where it adds something? */
  const adds = (c: Case) => rateOn(c.line, c.country, 1e9, `${c.month}-15`).extras.some((x) => x.percent > 0);
  const part = (list: Case[]) => ({ cases: list.length, value: worth(list), close: 1 - list.filter(off).length / list.length, close_by_value: byValue(list) });
  const due = quiet.filter(adds), free = quiet.filter((c) => !adds(c)), old = due.filter((c) => c.month < "2025");
  /** The shoe that the site opens with. */
  const { line } = answer(START).rate.after, { country } = START.after, own = quiet.filter((c) => c.line === line && c.country === country);
  const since = own.filter((c) => c.month >= "2025-10"), before = own.filter((c) => c.month < "2025-02"), high = since.map((c) => c.table - c.real);
  return {
    all: look(quiet), calm: look(quiet.filter((c) => c.month < "2025")), y2025: look(of("2025")), y2026: look(of("2026")),
    by_value: { all: byValue(quiet), by_year: Object.fromEntries(years.map((y) => [y, byValue(of(y))])) },
    without_extra: part(free), with_extra: { ...part(due), before_2025: { ...part(old), countries: [...new Set(old.map((c) => c.country))].sort() }, since_2025: part(due.filter((c) => c.month >= "2025")) },
    this_shoe: { line, country, months: since.length, missed: since.filter(off).length, least: Math.min(...high), most: Math.max(...high), before: { months: before.length, missed: before.filter(off).length } },
  };
}
export type After = ReturnType<typeof after>;

if (import.meta.main) {
  const root = join(import.meta.dirname, ".."), result = after(read(readFileSync(join(root, "tests/imports.csv"), "utf8")));
  writeFileSync(join(root, "tests/results/customs-after.json"), JSON.stringify(result, null, 1) + "\n");
  console.log(result);
}
