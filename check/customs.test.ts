// Tries the check itself on invented ships: a right table has to pass, and wrong ones must not.
import assert from "node:assert/strict";
import test from "node:test";
import table from "../data/duties.json" with { type: "json" };
import { rateOn } from "../src/model/tariff.ts";
import { predict, read, score, sift, type Row } from "./customs.ts";

const DAY = 86_400_000, iso = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
const seaDays = table.sea_days as unknown as Record<string, [number, number]>;
const LINES = ["6404.11.90", "6404.11.89", "6404.19.90", "6404.19.39", "6402.99.31", "6402.99.90", "6402.91.90", "6403.99.60", "6403.99.90", "6403.91.60", "6404.11.20", "6402.99.80"];
type World = (line: string, country: string, worth: number, entered: number, loaded: number) => number;
const asTheTable: World = (line, country, worth, entered, loaded) => rateOn(line, country, worth, iso(entered), iso(loaded)).whole;

/** Months of invented ships. Each comes in on some day, after some trip, and customs charges what `world` says. */
function ships(world: World, first = 2023): Row[] {
  let seed = 7;
  const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), between = (a: number, b: number) => a + Math.floor(random() * (b - a + 1));
  const rows: Row[] = [];
  for (let year = first; year <= 2026; year++) for (let m = 1; m <= (year === 2026 ? 10 : 12); m++) {
    const from = Date.UTC(year, m - 1, 1) / DAY, days = Date.UTC(year, m, 1) / DAY - from, month = `${year}-${String(m).padStart(2, "0")}`;
    for (const line of LINES) for (const country of Object.keys(seaDays)) {
      const cheap = line.endsWith("80") || line.endsWith("89"), sum: Record<string, Row> = {};
      for (let i = between(3, 25); i > 0; i--) {
        const entered = from + between(0, days - 1), trip = between(...seaDays[country]!), pairs = between(1000, 20000), worth = cheap ? 7 + 4 * random() : 13 + 30 * random();
        const odd = random(), code = odd < 0.02 ? "79" : odd < 0.025 ? "10" : "69";
        const row = (sum[code] ??= { month, line, country, code, pairs: 0, value: 0, duty: 0, held_back: false });
        row.pairs += pairs; row.value += pairs * worth;
        if (code === "69") row.duty += pairs * worth * world(line, country, worth, entered, entered - trip);
      }
      rows.push(...Object.values(sum));
    }
  }
  return rows;
}

test("a right table passes", () => {
  const { pass, got, cases } = score(ships(asTheTable));
  console.log(`  a perfect table: ${(100 * got.quiet_share).toFixed(1)}% of ${cases.quiet} quiet cases, ${got.middle.toFixed(2)} points in ${cases.moving} moving ones, the rival ${got.rival.toFixed(2)}`);
  assert.ok(pass);
});

test("a table with wrong base rates doesn't pass", () => {
  assert.equal(score(ships((...a) => asTheTable(...a) + 0.01)).marks.quiet, false);
});

test("a table that has every change six weeks early doesn't pass", () => {
  const { marks, got } = score(ships((l, c, w, entered, loaded) => asTheTable(l, c, w, entered - 45, loaded - 45)));
  console.log(`  six weeks off: ${got.middle.toFixed(2)} points, the rival ${got.rival.toFixed(2)}`);
  assert.equal(marks.moving && marks.rival, false);
});

test("the rate in the law, without ships that were under way, is the rival and can't beat itself", () => {
  const { marks, got } = score(ships((l, c, w, entered) => asTheTable(l, c, w, entered, entered)));
  console.log(`  a world without a grace period: ${got.middle.toFixed(2)} points, the rival ${got.rival.toFixed(2)}`);
  assert.equal(marks.rival, false);
});

test("quiet and moving months are told apart", () => {
  assert.deepEqual(predict("6404.11.90", "VNM", "2024-07", 25), { table: 20, moving: false, rival: 20 });
  assert.equal(predict("6404.11.90", "VNM", "2025-08", 25).moving, true); // 10 points became 20 on August 7
  assert.equal(predict("6404.11.90", "CHN", "2020-02", 25).moving, true); // 15 points became 7.5 on February 14
  const cheap = predict("6404.11.89", "VNM", "2024-07", 9);
  assert.ok(Math.abs(cheap.table - 30) < 1e-9); // 20% and 90 cents on $9
});

const row = (more: Partial<Row>): Row => ({ month: "2024-07", line: "6404.11.90", country: "VNM", code: "69", pairs: 10_000, value: 250_000, duty: 50_000, held_back: false, ...more });
test("what the rules leave out is left out, and counted", () => {
  const { cases, by_congress, left_out } = sift([
    row({}), row({ code: "79", value: 900_000, duty: 0 }), // the same case, with a part that has no duty worked out
    row({ country: "CHN", value: 99_999 }),
    row({ line: "6404.11.89", held_back: true }), row({ line: "6404.11.89", country: "IDN", pairs: 0 }),
    row({ line: "6404.11.90", country: "ITA", held_back: true }), // no cents, so the pairs don't matter
    row({ line: "6402.99.31", month: "2019-05" }), row({ line: "6402.99.31", month: "2018-09" }),
  ]);
  assert.deepEqual(cases.map((c) => [c.country, c.line, c.month, c.real]), [["VNM", "6404.11.90", "2024-07", 20], ["ITA", "6404.11.90", "2024-07", 20], ["VNM", "6402.99.31", "2018-09", 20]]);
  assert.deepEqual(by_congress.map((c) => c.month), ["2019-05"]);
  assert.deepEqual(left_out, { no_duty: { cases: 1, value: 900_000 }, small: { cases: 1, value: 99_999 }, held_back: { cases: 2, value: 500_000 } });
});

test("the parts of a case are put together, whatever their rate code, and one hidden part is enough to leave it out", () => {
  const { cases, left_out } = sift([row({ code: "61" }), row({ code: "10", duty: 0 }), row({ line: "6404.11.89" }), row({ line: "6404.11.89", code: "61", held_back: true })]);
  assert.deepEqual(cases.map((c) => [c.line, c.value, c.real]), [["6404.11.90", 500_000, 10]]);
  assert.deepEqual(left_out.held_back, { cases: 1, value: 500_000 });
});

test("of the months in which the rate changed, only those since February 2025 are judged", () => {
  const { cases, by_month } = score([row({ month: "2020-02", line: "6402.91.90", country: "CHN" }), row({ month: "2025-08" })]);
  assert.deepEqual(cases, { quiet: 0, moving: 1, moving_before: 1 }); assert.deepEqual(by_month.map((m) => m.month), ["2025-08"]);
});

test("a file is read back as it was written", () => {
  assert.deepEqual(read("month,line,country,code,pairs,value,duty,held_back\n2024-07,6404.11.90,VNM,69,1000,25000,5000,0\n"), [{ month: "2024-07", line: "6404.11.90", country: "VNM", code: "69", pairs: 1000, value: 25000, duty: 5000, held_back: false }]);
  assert.throws(() => read("something,else\n1,2"));
});
