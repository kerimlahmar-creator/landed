// Looked at after test 3 had run and missed, to understand why. It judges nothing and changes nothing.
//   node check/companies-after.ts        reads the two lists again and writes tests/results/companies-after.json
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { imports2024, readCompanies, readStated, score, weigh, type Company, type Stated } from "./companies.ts";
import { read } from "./customs.ts";

export function after(companies: Company[], figures: Stated[], elsewhere: Record<string, number>) {
  const all = score(companies, figures, elsewhere), counted = all.companies.filter((c) => c.counted);

  /** Would another reading of an open point have changed the verdict? Each changes one thing. */
  const OWN = "Genesco, only the brands it imports itself";
  const filled = (c: Company): Company => {
    // The part of the goods without a country in the report comes from where US shoe imports come from.
    const given = Object.values(c.shares).reduce((n, s) => n + s, 0);
    if (given === 0 || given >= 95) return c;
    const own = weigh(c.shares), shares: Record<string, number> = {};
    for (const k of new Set([...Object.keys(own), ...Object.keys(elsewhere)])) shares[k] = given * (own[k] ?? 0) + (100 - given) * (elsewhere[k] ?? 0);
    return { ...c, shares };
  };
  const readings: Record<string, Company[]> = {
    "Genesco with only the brands it imports itself": companies.map((c) => (c.company === "Genesco" ? { ...c, counts: "no" } : c.company === OWN ? { ...c, counts: "yes" } : c)),
    "Crocs and Steve Madden: the part without a country comes from where US imports do": companies.map(filled),
    "without Weyco, whose figure is what it paid at customs": companies.map((c) => (c.company === "Weyco" ? { ...c, counts: "no" } : c)),
    "without the two forecasts, Deckers and ASICS": companies.map((c) => (c.company === "Deckers" || c.company === "ASICS" ? { ...c, counts: "no" } : c)),
    "without Birkenstock, whose bill could only be zero": companies.map((c) => (c.company === "Birkenstock" ? { ...c, counts: "no" } : c)),
  };
  const others = Object.entries(readings).map(([reading, list]) => { const r = score(list, figures, elsewhere); return { reading, verdict: r.verdict, hits: r.hits, counted: r.counted, middle: r.middle }; });

  /** Too low, and how long the stock lasts. */
  const low = counted.filter((c) => c.ratio < 1), high = counted.filter((c) => c.ratio > 1);
  return {
    too_high: high.map((c) => c.company), too_low: low.map((c) => c.company),
    days_of_stock: { least_of_the_too_low: Math.min(...low.map((c) => c.days_of_stock)), most_of_the_too_high: Math.max(...high.map((c) => c.days_of_stock)) },
    other_readings: others,
  };
}
export type CompaniesAfter = ReturnType<typeof after>;

if (import.meta.main) {
  const root = join(import.meta.dirname, ".."), file = (n: string) => readFileSync(join(root, "tests", n), "utf8");
  const result = after(readCompanies(file("company-inputs.csv")), readStated(file("company-figures.csv")), imports2024(read(file("imports.csv"))));
  writeFileSync(join(root, "tests/results/companies-after.json"), JSON.stringify(result, null, 1) + "\n");
  console.log(result);
}
