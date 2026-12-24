// Is tests/imports.csv whole? Test 1 itself reads what it gets: an empty field counts as 0, and a missing year isn't missed.
// So results.ts and imports.test.ts ask this first.
import type { Row } from "./customs.ts";

export const FROM = "2017-01", TO = "2026-10";
export const COUNTRIES = ["BGD", "CHN", "IDN", "IND", "ITA", "KHM", "VNM"];

export function monthsBetween(from: string, to: string): string[] {
  const list: string[] = [];
  for (let [y, m] = from.split("-").map(Number) as [number, number]; `${y}-${String(m).padStart(2, "0")}` <= to; m === 12 ? (y++, m = 1) : m++) list.push(`${y}-${String(m).padStart(2, "0")}`);
  return list;
}

/** Everything that is wrong with the file, or nothing. */
export function problems(csv: string, rows: Row[]): string[] {
  const found: string[] = [], seen = new Set<string>(), there = new Set<string>();
  if (!csv.endsWith("\n")) found.push("the last line isn't finished");
  csv.trimEnd().split("\n").slice(1).forEach((line, i) => {
    const cells = line.split(",");
    if (cells.length !== 8 || !/^\d{4}-\d\d,\d{4}\.\d\d\.\d\d,[A-Z]{3},\w+,\d+,\d+,\d+,[01]$/.test(line)) found.push(`line ${i + 2} isn't complete: ${line}`);
  });
  for (const r of rows) {
    const key = `${r.month} ${r.line} ${r.country} ${r.code}`;
    if (seen.has(key)) found.push(`twice in the file: ${key}`);
    seen.add(key); there.add(`${r.country} ${r.month}`);
  }
  for (const c of COUNTRIES) {
    const gone = monthsBetween(FROM, TO).filter((m) => !there.has(`${c} ${m}`));
    if (gone.length) found.push(`${c} has nothing in ${gone.length} months, the first is ${gone[0]}`);
  }
  for (const c of new Set(rows.map((r) => r.country))) if (!COUNTRIES.includes(c)) found.push(`a country that the test doesn't know: ${c}`);
  return found;
}
