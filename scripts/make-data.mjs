#!/usr/bin/env node
// Makes data/costs.json and data/duties.json. docs/SPEC.md, section 2, says what is in them.
// Rates and dates come from the two data blocks at the end of docs/research/duties.md.
// The rules for goods that were already at sea are written here by hand, from the "exemptions" text of the same rows.
//   node scripts/make-data.mjs          writes both files
//   node scripts/make-data.mjs --check  fails if they differ from what the notes give
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const note = readFileSync(join(root, "docs/research/duties.md"), "utf8");
const blocks = [...note.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[1]));
const base = blocks.find((b) => b[0]?.hts), extra = blocks.find((b) => b[0]?.authority);
if (!base || !extra) throw new Error("The two data blocks are missing from docs/research/duties.md");

// ---------------------------------------------------------------- tariffs
const lines = base.map((r) => ({ line: r.hts, percent: r.rate_percent, cents: r.rate_cents_per_pair, worth: r.value_rule, about: r.description }));
const known = new Set(lines.map((l) => l.line));

const JUNE_16 = "2025-06-16"; // last day before which goods loaded before the April 2025 duties had to be entered
const BEFORE_APRIL = { loaded_before: "2025-04-05", entered_before: JUNE_16, percent: 0 };
/** Rules for goods at sea, by law, first day and country ("*" is every country). */
const AT_SEA = [
  { law: /fentanyl/, start: ["2025-02-04", "2025-03-04"], rules: [{ loaded_before: "2025-02-01", entered_before: "2025-03-07", percent: 0 }] },
  { law: /reciprocal/, start: ["2025-04-05", "2025-04-10", "2025-05-14"], rules: [BEFORE_APRIL] },
  { law: /reciprocal/, start: ["2025-04-09"], rules: [BEFORE_APRIL, { loaded_before: "2025-04-09", entered_before: JUNE_16, percent: 10 }] },
  { law: /reciprocal/, start: ["2025-04-10"], country: "CHN", rules: [BEFORE_APRIL, { loaded_before: "2025-04-10", entered_before: JUNE_16, percent: 10 }] },
  { law: /reciprocal/, start: ["2025-08-07"], rules: [{ loaded_before: "2025-08-07", entered_before: "2025-10-05", percent: 10, how: "add" }] },
  { law: /Russian oil/, start: ["2025-08-27"], rules: [{ loaded_before: "2025-08-27", entered_before: "2025-09-17", percent: 0 }] },
  { law: /Section 122/, start: ["2026-02-24"], rules: [{ loaded_before: "2026-02-24", entered_before: "2026-02-28", percent: 0 }] },
  { law: /forced labor/, start: ["2026-07-24"], rules: [{ loaded_before: "2026-07-24", entered_before: "2026-07-28", percent: 0 }] },
];
const NAMES = [[/List 4A/, "China technology case (Section 301)"], [/fentanyl/, "Fentanyl duty (IEEPA)"], [/reciprocal/, "Reciprocal duty (IEEPA)"], [/Russian oil/, "Russian oil duty (IEEPA)"], [/southern border/, "Border duty (IEEPA)"], [/Section 122/, "10% surcharge (Section 122)"], [/forced labor/, "Forced labor duty (Section 301)"]];

const extras = extra.map((r) => {
  const scope = r.hts_scope === "all" ? "all" : String(r.hts_scope).split(/[,;\s]+/).filter((x) => /^\d{4}\.\d\d\.\d\d$/.test(x));
  if (scope !== "all") for (const l of scope) if (!known.has(l)) throw new Error(`${l} is in an extra duty but has no base rate`);
  const name = NAMES.find(([re]) => re.test(r.authority))?.[1];
  if (!name) throw new Error(`No short name for ${r.authority}`);
  const fits = AT_SEA.filter((a) => a.law.test(r.authority) && a.start.includes(r.start) && (!a.country || a.country === r.country_iso3));
  const rules = (fits.find((a) => a.country) ?? fits[0])?.rules ?? [];
  if (/oaded before/.test(r.exemptions ?? "") !== rules.length > 0) throw new Error(`Goods at sea: ${r.country_iso3} ${r.authority} ${r.start} says one thing in the note and another here`);
  if (!["add", "raise_total_to"].includes(r.combine)) throw new Error(`How to add ${r.combine}?`);
  return { country: r.country_iso3, name, law: r.authority, lines: scope, percent: r.rate_percent, how: r.combine === "add" ? "add" : "raise_to", first: r.start, last: r.end || null, at_sea: rules };
});

const duties = {
  about: "US tariffs on sneakers. Made by scripts/make-data.mjs from docs/research/duties.md. Percent of customs value.",
  as_of: "2026-12-23",
  lines, extras,
  proposed: { about: "Proposed on November 25, 2026, not in force. Takes the place of the forced labor duty. Each rate is a ceiling (up to).", replaces: "Forced labor duty (Section 301)", percent: { VNM: 35, CHN: 20, IDN: 18, KHM: 18, IND: 25 },
    // the second rate that each notice names. The model doesn't use it, the page mentions it
    other: { VNM: { percent: 20, agreement: true }, CHN: { percent: 40, agreement: false }, IDN: { percent: 25, agreement: false }, KHM: { percent: 25, agreement: false }, IND: { percent: 17, agreement: true } } },
  settings: { "2024": "2024-07-01", "2025-10": "2025-10-15", today: "2026-12-23" },
  port_fees_percent: { processing: 0.3464, harbor: 0.125 },
  // 19 CFR 24.23(c)(1)(iv): goods of the least-developed countries don't owe the processing fee, whatever is claimed for them
  no_processing_fee: ["KHM"],
  // Congress lowered the duty for some shoes on these lines. The import records don't say for which (Public Law 115-239, sections 1264 to 1328).
  cut_by_congress: { first: "2018-10-13", last: "2020-12-31", lines: ["6402.91.40", "6402.91.70", "6402.91.80", "6402.99.31", "6402.99.90", "6403.99.60", "6403.99.90", "6404.11.20", "6404.11.41", "6404.11.51", "6404.11.61", "6404.11.69", "6404.11.71", "6404.11.81", "6404.11.90", "6404.19.36", "6404.19.37", "6404.19.39", "6404.19.42", "6404.19.52", "6404.19.72", "6404.19.82", "6404.19.87", "6404.19.90"] },
  sea_days: { CHN: [15, 45], VNM: [20, 45], IDN: [20, 45], KHM: [20, 45], IND: [25, 45], BGD: [25, 45], ITA: [14, 25] },
};

// ---------------------------------------------------------------- costs
const n = (id, about, low, mid, high, source) => ({ id, about, low, mid, high, source });
const costs = {
  about: "The cost numbers. Made by scripts/make-data.mjs. Sources: docs/research/costs.md, by section.",
  year: 2024,
  numbers: [
    n("fob", "Factory price of the Vietnam pair, share of the list price", 0.2, 7 / 30, 4 / 15, "costs 4"),
    n("materials", "Materials, share of the factory price", 0.36, 0.45, 0.55, "costs 1"),
    n("workers", "Pay of the people who make the shoe, share of the factory price", 0.1, 0.19, 0.25, "costs 2"),
    n("running", "Workshop costs, office and development, share of the factory price", 0.11, 0.25, 0.32, "costs 3"),
    n("factory_profit", "Factory profit before tax, share of the factory price", 0.02, 0.11, 0.21, "costs 3"),
    n("effort", "What the work on a pair costs in another country, against Vietnam", 0.7, 1, 1.3, "choice"),
    n("freight", "Freight and insurance, multiple of the country's figure for 2024", 0.7, 1, 1.5, "costs 5"),
    n("wholesale", "What the store pays the brand, share of the list price", 0.45, 0.5, 0.55, "costs 7"),
    n("brand_costs", "What the brand spends on running itself, share of the wholesale price", 0.25, 0.3, 0.4, "costs 6"),
    n("brand_tax", "Income tax, share of the brand's profit", 0.13, 0.2, 0.27, "costs 6"),
    n("discount", "Average discount, share of the list price", 0.02, 0.1, 0.19, "costs 9"),
    n("store_costs", "What the store spends on running itself, share of the price paid", 0.32, 0.37, 0.42, "costs 8"),
  ],
  countries: {
    VNM: { name: "Vietnam", hour: 2.18, freight: 0.73 },
    CHN: { name: "China", hour: 5.22, freight: 0.48 },
    IDN: { name: "Indonesia", hour: 2.78, freight: 0.62 },
    KHM: { name: "Cambodia", hour: 1.56, freight: 0.32 },
    IND: { name: "India", hour: 2.17, freight: 0.76 },
  },
  detail: {
    materials: { upper: 0.39, midsole: 0.17, laces: 0.16, outsole: 0.11, box: 0.08, glue: 0.05, insole: 0.04 },
    running: { workshop: 0.48, office: 0.52 },
    brand_costs: { marketing: 0.3, warehouses: 0.2, design: 0.04, other: 0.46 },
    store_costs: { staff: 0.4, rent: 0.25, other: 0.35 },
  },
  sliders: { price: [40, 120, 250], shopper_share: [0, 0.7, 1], factory_share: [0, 0.05, 0.5], own_tariff: [0, 200] },
  // What studies found, for the buttons beside the two sliders. Only the 12% is about shoes. Details: duties 4.
  // same_percent: the share of the dollars if shoe prices rose by the same percent as in the study. For the pair at the start,
  // with $108 paid and $28 of customs value: 0.7% x 108 / (20% x 28), and 25% x 108 x ln(1.3297 / 1.2047) / (12.5% x 28).
  studies: {
    shopper_share: [
      { share: 0.07, same_percent: 0.14, who: "Cavallo, Gopinath, Neiman, Tang", published: 2021, about: "Two big stores, 2018 to 2020. Worked out from their 0.7% rise, if import cost is half of the shelf price. A newer study of the same tariffs disagrees, and says almost all", url: "https://www.hbs.edu/ris/Publication%20Files/aeri.20190536_7e3e09a3-dc15-4bae-b042-c6519f7e1ef5.pdf" },
      { share: 0.12, who: "Minton, Ray, Somale (Federal Reserve)", published: 2026, about: "Shoes alone, January 2025 to February 2026. A hint at most, and probably too low by now. It is worked out here from one row of 58, and some rows are below −1,000% or above 1,000%", url: "https://www.federalreserve.gov/econres/notes/feds-notes/detecting-tariff-effects-on-consumer-prices-in-real-time-part-II-accessible-20260408.htm" },
      { share: 0.45, same_percent: 0.76, who: "Cavallo, Llamas, Vazquez", published: 2026, about: "Five big stores, to October 2025, seven months after the first big tariffs. The authors call it a lower bound. Hardly any of the goods are clothes or shoes", url: "https://www.pricinglab.org/files/TrackingTariffs_Cavallo_Llamas_Vazquez-2026.pdf" },
      { share: 0.7, who: "Congressional Budget Office", published: 2026, about: "All goods in the near term. An assumption for a budget forecast, not a measurement", url: "https://web.archive.org/web/20260211194322id_/https://www.cbo.gov/system/files/2026-02/61882-Outlook-2026.pdf" },
      { share: 1, who: "Minton, Ray, Somale (Federal Reserve)", published: 2026, about: "All goods, official prices of 2025 after seven months. The authors call it tentative", url: "https://www.federalreserve.gov/econres/notes/feds-notes/detecting-tariff-effects-on-consumer-prices-in-real-time-part-II-20260408.html" },
      { share: 1, who: "Bai, Jaccard, Stumpner", published: 2026, about: "Packaged goods at checkouts, 2018 to 2019. Almost all", url: "https://conference.nber.org/conf_papers/f243685.pdf" },
      { share: 1, who: "Amiti, Heise, Weinstein (New York Fed)", published: 2026, about: "Consumer goods, official prices of 2025. 26% in percent, which is about all in dollars", url: "https://www.newyorkfed.org/medialibrary/media/research/staff_reports/sr1201.pdf" },
    ],
    factory_share: [
      { share: 0, who: "Ahn, Rotunno, Ruta (IMF)", published: 2026, about: "All goods, 2025, for the same variety", url: "https://www.imf.org/en/publications/wp/issues/2026/07/17/tariff-pass-through-and-import-reallocation-577819" },
      { share: 0.05, who: "Congressional Budget Office", published: 2026, about: "All goods. An assumption for a budget forecast, not a measurement", url: "https://web.archive.org/web/20260211194322id_/https://www.cbo.gov/system/files/2026-02/61882-Outlook-2026.pdf" },
      { share: 0.08, who: "Gopinath, Neiman", published: 2026, about: "All goods, 2025. For clothing, the nearest thing to shoes, they get 16%", url: "https://www.aeaweb.org/articles?id=10.1257/jep.20251486" },
      { share: 0.1, who: "Fajgelbaum, Khandelwal", published: 2026, about: "All goods, 2025, by quarter", url: "https://www.brookings.edu/wp-content/uploads/2026/03/1_Fajgelbaum-Khandelwal_unembargoed.pdf" },
      { share: 0.36, who: "Ganapati, Hottman", published: 2026, about: "All goods, 2018 to 2019, counting the discounts for big orders", url: "https://www.sganapati.com/files/Ganapati_Hottman_2026_Did_Foreigners_Pay_Americas_Tariffs.pdf" },
      { share: 0.47, who: "Freund", published: 2026, about: "All goods, 2025, from 50 countries. The figure is from the Tax Foundation's review", url: "https://taxfoundation.org/blog/exporters-bore-higher-share-2025-tariffs-than-previously-estimated/" },
    ],
  },
};

let wrong = 0;
mkdirSync(join(root, "data"), { recursive: true });
for (const [name, data] of [["duties", duties], ["costs", costs]]) {
  const file = join(root, "data", `${name}.json`), text = JSON.stringify(data, null, 1) + "\n";
  if (process.argv.includes("--check")) { const same = existsSync(file) && readFileSync(file, "utf8") === text; console.log(`${same ? "same" : "DIFFERENT"}  data/${name}.json`); wrong += same ? 0 : 1; }
  else { writeFileSync(file, text); console.log(`written  data/${name}.json  ${(text.length / 1024).toFixed(0)} KB`); }
}
process.exitCode = wrong ? 1 : 0;
