// A layer's volume is its amount. That is checked the slow way: points are thrown at the shoe, and how many land in a layer has to come out as its dollars.
// The heights come from a table that was made together with the shoe. The points only use the shoe itself, the same grid that the picture is drawn from.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { gunzipSync } from "node:zlib";
import { money } from "../page/money.ts";
import { OPENS, type Choice } from "../page/state.ts";
import { measure, unpack } from "./shape.ts";

const packed = gunzipSync(readFileSync(new URL("./shoe.bin", import.meta.url)));
const { facts, grid } = unpack(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength) as ArrayBuffer), { pour, volumeAt, heightOf } = measure(facts);

let seed = 20261224;
const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

/** The heights of a few million points inside the liquid's space, one in each small cube, and how much one of them stands for. */
const PER_CUBE = 0.8, heights: number[] = [];
{
  const [nx, ny, nz] = facts.n, [, ly] = facts.lo, { step } = facts, side = step * PER_CUBE;
  const at = (x: number, y: number, z: number) => grid[2 * (x + nx * (y + ny * z)) + 1]!;
  for (let z = 0; z < step * (nz - 1); z += side) for (let y = Math.max(0, facts.floor - ly - side); y < Math.min(step * (ny - 1), facts.brim - ly + side); y += side) for (let x = 0; x < step * (nx - 1); x += side) {
    const p = [(x + random() * side) / step, (y + random() * side) / step, (z + random() * side) / step] as const;
    const [i, j, k] = p.map(Math.floor) as [number, number, number]; if (i >= nx - 1 || j >= ny - 1 || k >= nz - 1) continue;
    const [a, b, c] = [p[0] - i, p[1] - j, p[2] - k], mix = (u: number, v: number, w: number) => u + (v - u) * w;
    const inside = mix(mix(mix(at(i, j, k), at(i + 1, j, k), a), mix(at(i, j + 1, k), at(i + 1, j + 1, k), a), b), mix(mix(at(i, j, k + 1), at(i + 1, j, k + 1), a), mix(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), a), b), c);
    const high = ly + p[1] * step; if (inside < 0 && high >= facts.floor && high < facts.brim) heights.push(high);
  }
}
const perPoint = (facts.step * PER_CUBE) ** 3 / 1000; // in millilitres
const between = (low: number, high: number) => heights.reduce((n, h) => n + (h >= low && h < high ? 1 : 0), 0) * perPoint;

test("the shoe holds as much as its table says, at every height", () => {
  assert.ok(heights.length > 1e5, String(heights.length));
  for (let y = facts.floor + 4; y <= facts.brim; y += 8) {
    const counted = between(facts.floor, y), said = volumeAt(y);
    assert.ok(Math.abs(counted - said) < facts.full * 0.004, `up to ${y} mm: ${counted.toFixed(1)} ml counted, ${said.toFixed(1)} in the table`);
  }
});

/** How far the counted dollars are from the amounts, at worst, if the shoe is filled this way. */
function off(c: Choice, fill = pour): number {
  const m = money(c), price = c.price * 100, { edges } = fill(m.layers.map((l) => Math.max(0, l.cents) / price));
  let worst = 0, sum = 0;
  m.layers.forEach((l, i) => {
    const inShoe = Math.max(0, Math.min(l.cents, price - sum)); sum += Math.max(0, l.cents); // what is over the brim lies on the table
    worst = Math.max(worst, Math.abs((between(edges[i]!, edges[i + 1]!) / facts.full) * price - inShoe));
  });
  return worst;
}

test("points thrown at the shoe give back every amount", () => {
  const pick = (part: Partial<Choice>): Choice => ({ ...OPENS, ...part });
  for (const c of [OPENS, pick({ day: "2024" }), pick({ country: "CHN", day: "own", own: 0 }), pick({ day: "own", own: 200 }), pick({ price: 250, country: "KHM", day: "proposed" })]) {
    const cents = off(c) * (120 / c.price);
    assert.ok(cents < 6, `${cents.toFixed(1)} cents of $120 off, for ${JSON.stringify(c)}`);
  }
  // and a shoe that is filled wrongly would be noticed
  assert.ok(off(OPENS, (parts) => pour(parts.map((p) => p * 0.98))) > 60, "filled to 98%");
  assert.ok(off(OPENS, (parts) => { let sum = 0; return { edges: [facts.floor, ...parts.map((p) => facts.floor + Math.min(1, (sum += p)) * (facts.brim - facts.floor))], over: 0 }; }) > 200, "a layer's height, and not its volume, is its amount");
});

test("a volume and its height belong together", () => {
  for (let v = 5; v < facts.full; v += 45) assert.ok(Math.abs(volumeAt(heightOf(v)) - v) < 0.01, String(v));
  assert.deepEqual([heightOf(facts.full), heightOf(facts.full * 2)], [facts.brim, facts.brim]);
  assert.ok(Math.abs(pour([0.5, 0.6]).over - 0.1 * facts.full) < 1e-9 && pour([0.5, 0.4]).over === 0);
});
