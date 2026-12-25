#!/usr/bin/env node
// The model was written twice from docs/SPEC.md: in TypeScript (src/model) and in Python (check/landed.py), by two
// authors who didn't see each other's code. This runs both on made-up shoes and compares every number.
//   node check/compare.mjs
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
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
  ["dearest", settings({ price: 250 })],
  ["no tariff at all", settings({ before: shoe({ tariff: 0 }), after: shoe({ tariff: 0 }) })],
  ["highest tariff, factory pays half", settings({ after: shoe({ tariff: 200 }), factory_share: 0.5 })],
  ["highest tariff, shopper pays all", settings({ after: shoe({ tariff: 200 }), shopper_share: 1, factory_share: 0 })],
  ["highest tariff, shopper pays nothing", settings({ price: 250, after: shoe({ country: "CHN", tariff: 200 }), shopper_share: 0, factory_share: 0 })],
  ["a tariff taken away", settings({ before: shoe({ country: "CHN", tariff: "2025-10" }), after: shoe({ country: "CHN", tariff: 0 }), factory_share: 0.5 })],
  ["everything changes", settings({ price: 65, before: shoe({ country: "IND", upper: "leather", use: "casual", tariff: "2025-10" }), after: shoe({ country: "KHM", upper: "plastic", band: true, tariff: "proposed" }), shopper_share: 0.33, factory_share: 0.21 })],
  ...COUNTRIES.flatMap((country) => SETTINGS.map((tariff) => [`${country} ${tariff}`, settings({ after: shoe({ country, tariff }) })])),
  ["the main number at the end of its range", settings({ price: 54, after: shoe({ country: "KHM", upper: "plastic", band: true, tariff: "today" }) })],
  // Prices where the factory price sits near $12, where the tariff line changes
  ...[50, 51.4, 51.43, 52, 60].map((price) => [`near $12, ${price}`, settings({ price, after: shoe({ upper: "plastic", band: true, country: "CHN", tariff: "today" }) })]),
  ...Array.from({ length: 60 }, (_, i) => {
    const any = () => shoe({ country: pick(COUNTRIES), upper: pick(["textile", "plastic", "leather"]), use: pick(["sport", "casual"]), band: random() < 0.5, tariff: random() < 0.25 ? Math.round(random() * 2000) / 10 : pick(SETTINGS) });
    return [`random ${i + 1}`, { price: Math.round(4000 + random() * 21000) / 100, before: any(), after: any(), shopper_share: random(), factory_share: random() / 2 }];
  }),
  // Settings that both must refuse
  ["price too low", settings({ price: 39 })],
  ["price too high", settings({ price: 251 })],
  ["share over 1", settings({ shopper_share: 1.2 })],
  ["unknown country", settings({ after: shoe({ country: "USA" }) })],
  ["tariff over 200", settings({ after: shoe({ tariff: 201 }) })],
];

// ---- Goods at sea: the rate on one day, for a pair that was loaded on another. The days on which a rule begins or ends,
// with the day before and the day after, all against each other, and then every tariff line on random days.
const duties = JSON.parse(readFileSync(join(here, "../data/duties.json"), "utf8")), DAY = 86_400_000, FROM = Date.UTC(2017, 0, 1), TO = Date.UTC(2026, 11, 31);
const iso = (ms) => new Date(ms).toISOString().slice(0, 10), LINES = duties.lines.map((l) => l.line), worth = () => Math.round(100 * (2 + 58 * random())) / 100;
const rates = [];
for (const country of Object.keys(duties.sea_days)) {
  const extras = duties.extras.filter((x) => x.country === country);
  const edges = [...new Set(extras.flatMap((x) => [x.first, x.last, ...x.at_sea.flatMap((r) => [r.loaded_before, r.entered_before])]).filter(Boolean).flatMap((d) => [-1, 0, 1].map((by) => iso(Date.parse(d) + by * DAY))))].sort();
  for (const entered of edges) for (const loaded of edges) if (loaded <= entered) rates.push({ line: pick(LINES), country, value: worth(), entered, loaded });
  for (const line of LINES) for (let i = 0; i < 8; i++) { const entered = FROM + Math.floor(random() * ((TO - FROM) / DAY + 1)) * DAY; rates.push({ line, country, value: worth(), entered: iso(entered), loaded: iso(entered - Math.floor(random() * 61) * DAY) }); }
}

const ask = (list, ...flag) => { const input = JSON.stringify(list), run = (command, file) => JSON.parse(execFileSync(command, [join(here, file), ...flag], { input, cwd: here, maxBuffer: 1 << 28, timeout: 180_000 })); return [run(process.execPath, "run.ts"), run("python3", "landed.py")]; };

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
const count = (n) => n.toLocaleString("en-US");
const [ours, theirs] = ask(cases.map(([, s]) => s));
cases.forEach(([name], i) => same(ours[i], theirs[i], name));
console.log(`${cases.length} made-up pairs, ${count(compared)} numbers compared`);
const [here_, there] = ask(rates, "--rates"), before = compared;
rates.forEach((r, i) => same(here_[i], there[i], Object.values(r).join(" ")));
console.log(`${count(rates.length)} days of entry and loading, ${count(compared - before)} numbers compared. Biggest gap: ${worst.toExponential(1)}${worstAt && ` (${worstAt})`}`);
// The page and the README say how much is compared.
for (const file of ["index.html", "README.md"]) for (const words of [`${cases.length} made-up pairs and ${count(rates.length)} made-up shipments`, `the same ${count(compared)} numbers`]) if (!readFileSync(join(here, "..", file), "utf8").includes(words)) wrong.push(`${file} should say "${words}"`);
console.log(wrong.length ? `${wrong.length} differences:\n  ${wrong.slice(0, 40).join("\n  ")}` : "Both versions agree on every number.");
process.exitCode = wrong.length ? 1 : 0;
