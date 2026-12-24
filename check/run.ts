// Runs the shipping model on a list of settings: JSON in, JSON out. For check/compare.mjs.
import { readFileSync } from "node:fs";
import { answer, ranges } from "../src/model/model.ts";

const cases = JSON.parse(readFileSync(0, "utf8"));
const results = cases.map((s: Parameters<typeof answer>[0]) => {
  try {
    return { ...answer(s), ranges: ranges(s) };
  } catch (error) {
    if (error instanceof RangeError) return { error: true };
    throw error;
  }
});
process.stdout.write(JSON.stringify(results));
