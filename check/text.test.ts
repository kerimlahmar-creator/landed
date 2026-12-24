// What the page says has to be what was read. check/text.ts tells how to write the file again after a change that is meant.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FILE, text } from "./text.ts";

test("everything that the page says for six settings is what was read", () => {
  const [now, read] = [text().split("\n"), readFileSync(FILE, "utf8").split("\n")];
  now.forEach((line, i) => assert.equal(line, read[i], `line ${i + 1} of tests/page.txt`));
  assert.equal(now.length, read.length);
});
