// Runs the shipping model: JSON in, JSON out. For check/compare.mjs.
//   node check/run.ts           a list of settings in, a list of answers out
//   node check/run.ts --rates   a list of { line, country, value, entered, loaded } in, a list of rates out
import { readFileSync } from "node:fs";
import { answer, ranges } from "../src/model/model.ts";
import { rateOn } from "../src/model/tariff.ts";

const asked = JSON.parse(readFileSync(0, "utf8"));
const settings = () => asked.map((s: Parameters<typeof answer>[0]) => {
  try {
    return { ...answer(s), ranges: ranges(s) };
  } catch (error) {
    if (error instanceof RangeError) return { error: true };
    throw error;
  }
});
const rates = () => asked.map((r: { line: string; country: string; value: number; entered: string; loaded: string }) => rateOn(r.line, r.country, r.value, r.entered, r.loaded));
process.stdout.write(JSON.stringify(process.argv.includes("--rates") ? rates() : settings()));
