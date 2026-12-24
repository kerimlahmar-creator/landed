// Rounding for the screen, so that the slices shown add up to the price shown. docs/SPEC.md, 3.8.
import { SLICES, type Pair, type Slice } from "./types.ts";

/** Dollars to whole cents, so that the parts add up to the total. The missing cents go to the parts that lost the most. */
export function shareCents(dollars: readonly number[], total: number): { parts: number[]; total: number } {
  const goal = Math.floor(total * 100 + 0.5);
  const parts = dollars.map((x) => Math.floor(x * 100));
  const lost = dollars.map((x, i) => Math.round((x * 100 - parts[i]!) * 1e6)); // or two equal amounts could differ in the last digit
  const order = dollars.map((_, i) => i).sort((a, b) => lost[b]! - lost[a]! || a - b); // the higher one wins a tie
  const missing = goal - parts.reduce((a, b) => a + b, 0);
  for (let k = 0; k < missing; k++) parts[order[k % order.length]!]!++;
  return { parts, total: goal };
}

/** Whole cents for every slice and for the list price. */
export function inCents(pair: Pair): { slices: Record<Slice, number>; list: number } {
  const { parts, total } = shareCents(SLICES.map((slice) => pair[slice]), pair.list);
  return { slices: Object.fromEntries(SLICES.map((slice, i) => [slice, parts[i]])) as Record<Slice, number>, list: total };
}
