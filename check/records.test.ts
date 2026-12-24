// The real file of import records is whole, and one that isn't would be noticed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { read } from "./customs.ts";
import { monthsBetween, problems } from "./records.ts";

const csv = readFileSync(new URL("../tests/imports.csv", import.meta.url), "utf8"), look = (text: string) => problems(text, read(text));

test("tests/imports.csv has every month and country, every field, and nothing twice", () => {
  assert.equal(monthsBetween("2017-01", "2026-10").length, 118);
  assert.deepEqual(look(csv), []);
});

test("a damaged copy is noticed", () => {
  const lines = csv.trimEnd().split("\n"), [head, ...rows] = lines as [string, ...string[]], joined = (list: string[]) => [head, ...list].join("\n") + "\n";
  const damaged: Record<string, string> = {
    "every 50th duty is empty": joined(rows.map((l, i) => (i % 50 ? l : l.replace(/,\d+,([01])$/, ",,$1")))),
    "one worth is n/a": joined(rows.map((l, i) => { const c = l.split(","); if (i === 7) c[5] = "n/a"; return c.join(","); })),
    "a year is missing": joined(rows.filter((l) => !l.startsWith("2023"))),
    "a country is missing": joined(rows.filter((l) => !l.includes(",VNM,"))),
    "every row is there twice": joined([...rows, ...rows]),
    "it stops in the middle of a line": csv.slice(0, -200),
  };
  for (const [what, text] of Object.entries(damaged)) assert.notEqual(look(text).length, 0, what);
});
