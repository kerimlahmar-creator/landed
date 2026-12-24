// Works out one result again from the records and prints it. It writes nothing.
//   node check/again.ts customs        or customs-after, prices, prices-after, companies, companies-after
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { after as companiesAfter } from "./companies-after.ts";
import { imports2024, readCompanies, readStated, score as companies } from "./companies.ts";
import { after as customsAfter } from "./customs-after.ts";
import { read, score as customs } from "./customs.ts";
import { after as pricesAfter } from "./prices-after.ts";
import { readFactory, readListed, score as prices } from "./prices.ts";

const file = (n: string) => readFileSync(join(import.meta.dirname, "../tests", n), "utf8");
const records = () => read(file("imports.csv"));
const shoes = () => [readFactory(file("factory-prices.csv")), readListed(file("list-prices.csv"))] as const;
const bills = () => [readCompanies(file("company-inputs.csv")), readStated(file("company-figures.csv")), imports2024(records())] as const;

export const RESULTS: Record<string, () => unknown> = {
  customs: () => customs(records()), "customs-after": () => customsAfter(records()),
  prices: () => prices(...shoes()), "prices-after": () => pricesAfter(...shoes()),
  companies: () => companies(...bills()), "companies-after": () => companiesAfter(...bills()),
};
if (import.meta.main) {
  const name = process.argv[2] ?? "", work = RESULTS[name];
  if (!work) throw new Error(`Which result? One of: ${Object.keys(RESULTS).join(", ")}`);
  process.stdout.write(JSON.stringify(work(), null, 1) + "\n");
}
