// The twelve cost numbers, and 2,000 mixes of them for the ranges. docs/SPEC.md, 2.2 and 3.8.
import data from "../../data/costs.json" with { type: "json" };

export type NumberId =
  | "fob" | "materials" | "workers" | "running" | "factory_profit" | "effort"
  | "freight" | "wholesale" | "brand_costs" | "brand_tax" | "discount" | "store_costs";
export type Numbers = Record<NumberId, number>;

const list = data.numbers as { id: NumberId; low: number; mid: number; high: number }[];
const from = (value: (n: (typeof list)[number], i: number) => number) => Object.fromEntries(list.map((n, i) => [n.id, value(n, i)])) as Numbers;

export const middle: Numbers = from((n) => n.mid);
export const countries = data.countries;
export const studies = data.studies;

const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37];
const FIRST = 21, COUNT = 2000;

/** Halton's sequence: spreads points evenly, and gives the same ones every time. */
function halton(i: number, base: number): number {
  let f = 1, r = 0;
  while (i > 0) {
    f /= base;
    r += f * (i % base);
    i = Math.floor(i / base);
  }
  return r;
}

/** A value between low and high, most likely near mid. */
function triangle(u: number, low: number, mid: number, high: number): number {
  const k = (mid - low) / (high - low);
  return u < k ? low + Math.sqrt(u * (high - low) * (mid - low)) : high - Math.sqrt((1 - u) * (high - low) * (high - mid));
}

let made: Numbers[] | undefined;
export const mixes = (): Numbers[] =>
  (made ??= Array.from({ length: COUNT }, (_, k) => from((n, j) => triangle(halton(FIRST + k, PRIMES[j]!), n.low, n.mid, n.high))));
