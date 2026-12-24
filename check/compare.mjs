#!/usr/bin/env node
// The model was written twice from docs/SPEC.md: in TypeScript (src/model) and in Python (check/landed.py), by two
// authors who didn't see each other's code. This runs both on made-up shoes and compares every number.
//   node check/compare.mjs
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const here = import.meta.dirname, CLOSE = 1e-9;

// ---- Made-up cases. A small generator with a fixed seed, so that they are the same every time.
let seed = 20261223;
const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const pick = (list) => list[Math.floor(random() * list.length)];
const COUNTRIES = ["VNM", "CHN", "IDN", "KHM", "IND"], SETTINGS = ["2024", "2025-10", "today", "proposed"];
const shoe = (more = {}) => ({ country: "VNM", upper: "textile", use: "sport", band: false, tariff: "2024", ...more });
const settings = (more = {}) => ({ price: 120, before: shoe(), after: shoe({ tariff: "today" }), shopper_share: 0.7, factory_share: 0.05, ...more });

const cases = [
  ["the start", settings()],
  ["nothing changes", settings({ after: shoe() })],
  ["cheapest", settings({ price: 40 })],
  ["dearest", settings({ price: 200 })],
  ["no tariff at all", settings({ before: shoe({ tariff: 0 }), after: shoe({ tariff: 0 }) })],
  ["highest tariff, factory pays half", settings({ after: shoe({ tariff: 200 }), factory_share: 0.5 })],
  ["highest tariff, shopper pays all", settings({ after: shoe({ tariff: 200 }), shopper_share: 1, factory_share: 0 })],
  ["highest tariff, shopper pays nothing", settings({ price: 200, after: shoe({ country: "CHN", tariff: 200 }), shopper_share: 0, factory_share: 0 })],
  ["a tariff taken away", settings({ before: shoe({ country: "CHN", tariff: "2025-10" }), after: shoe({ country: "CHN", tariff: 0 }), factory_share: 0.5 })],
  ["everything changes", settings({ price: 65, before: shoe({ country: "IND", upper: "leather", use: "casual", tariff: "2025-10" }), after: shoe({ country: "KHM", upper: "plastic", band: true, tariff: "proposed" }), shopper_share: 0.33, factory_share: 0.21 })],
  ...COUNTRIES.flatMap((country) => SETTINGS.map((tariff) => [`${country} ${tariff}`, settings({ after: shoe({ country, tariff }) })])),
  ["the main number at the end of its range", settings({ price: 54, after: shoe({ country: "KHM", upper: "plastic", band: true, tariff: "today" }) })],
  // Prices where the factory price sits near $12, where the tariff line changes
  ...[50, 51.4, 51.43, 52, 60].map((price) => [`near $12, ${price}`, settings({ price, after: shoe({ upper: "plastic", band: true, country: "CHN", tariff: "today" }) })]),
  ...Array.from({ length: 60 }, (_, i) => {
    const any = () => shoe({ country: pick(COUNTRIES), upper: pick(["textile", "plastic", "leather"]), use: pick(["sport", "casual"]), band: random() < 0.5, tariff: random() < 0.25 ? Math.round(random() * 2000) / 10 : pick(SETTINGS) });
    return [`random ${i + 1}`, { price: Math.round(4000 + random() * 16000) / 100, before: any(), after: any(), shopper_share: random(), factory_share: random() / 2 }];
  }),
  // Settings that both must refuse
  ["price too low", settings({ price: 39 })],
  ["share over 1", settings({ shopper_share: 1.2 })],
  ["unknown country", settings({ after: shoe({ country: "USA" }) })],
  ["tariff over 200", settings({ after: shoe({ tariff: 201 }) })],
];

const input = JSON.stringify(cases.map(([, s]) => s));
const run = (command, ...args) => JSON.parse(execFileSync(command, args, { input, cwd: here, maxBuffer: 1 << 28 }));
const ours = run(process.execPath, join(here, "run.ts")), theirs = run("python3", join(here, "landed.py"));

let compared = 0, worst = 0, worstAt = "";
const wrong = [];
function same(a, b, path) {
  if (typeof a === "number" && typeof b === "number") {
    const gap = Math.abs(a - b);
    compared++;
    if (gap > worst) [worst, worstAt] = [gap, path];
    if (!(gap <= CLOSE)) wrong.push(`${path}: ${a} and ${b}`);
  } else if (a && b && typeof a === "object" && typeof b === "object") {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) same(a[key], b[key], `${path}.${key}`);
  } else if (a !== b && !path.endsWith(".name")) wrong.push(`${path}: ${JSON.stringify(a)} and ${JSON.stringify(b)}`);
}
cases.forEach(([name], i) => same(ours[i], theirs[i], name));

console.log(`${cases.length} made-up cases, ${compared.toLocaleString("en-US")} numbers compared. Biggest gap: ${worst.toExponential(1)}${worstAt && ` (${worstAt})`}`);
console.log(wrong.length ? `${wrong.length} differences:\n  ${wrong.slice(0, 40).join("\n  ")}` : "Both versions agree on every number.");
process.exitCode = wrong.length ? 1 : 0;
