// Tries the check itself on invented ships: a right table has to pass, and wrong ones must not.
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { after } from "./customs-after.ts";
import { predict, read, score, sift, type Row } from "./customs.ts";
import { asTheTable, ships } from "./invented.ts";

test("a right table passes", () => {
  const { pass, got, cases } = score(ships(asTheTable));
  console.log(`  a perfect table: ${(100 * got.quiet_share).toFixed(1)}% of ${cases.quiet} quiet cases, ${got.middle.toFixed(2)} points in ${cases.moving} moving ones, the rival ${got.rival.toFixed(2)}`);
  assert.ok(pass);
  // the rules say what such a table scores, and the results page works it out again
  const rules = readFileSync(new URL("../docs/SPEC.md", import.meta.url), "utf8"), said = rules.match(/a perfect table misses by about ([\d.]+) points in the middle case, and the rival by about (\d+\.\d)/);
  assert.deepEqual(said?.slice(1), [got.middle.toFixed(1), got.rival.toFixed(1)]);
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

test("the months with an extra duty and those without one are told apart", () => {
  const months = [row({}), row({ country: "CHN", value: 300_000, duty: 82_500 }), row({ country: "CHN", month: "2024-08", duty: 50_000 }), row({ month: "2025-11", duty: 100_000 }), row({ month: "2025-12", duty: 90_000 })];
  // knit from China has paid 7.5 points more since 2020, and Vietnam 20 more in late 2025. Of these five, the third and the last are off
  const { without_extra: free, with_extra: due } = after(months);
  assert.deepEqual([free.cases, free.close, free.value], [1, 1, 250_000]);
  assert.deepEqual([due.cases, due.close, due.value], [4, 0.5, 1_050_000]); assert.ok(Math.abs(due.close_by_value - 550 / 1050) < 1e-9);
  assert.deepEqual([due.before_2025.cases, due.before_2025.close, due.before_2025.countries, due.since_2025.cases, due.since_2025.close], [2, 0.5, ["CHN"], 2, 0.5]);
});

test("a file is read back as it was written", () => {
  assert.deepEqual(read("month,line,country,code,pairs,value,duty,held_back\n2024-07,6404.11.90,VNM,69,1000,25000,5000,0\n"), [{ month: "2024-07", line: "6404.11.90", country: "VNM", code: "69", pairs: 1000, value: 25000, duty: 5000, held_back: false }]);
  assert.throws(() => read("something,else\n1,2"));
});
