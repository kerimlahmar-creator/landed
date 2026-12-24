// Rounding for the screen, so that the slices shown add up to the price shown. docs/SPEC.md, 3.8.
import { SLICES, type Pair, type Slice } from "./types.ts";

/** Whole cents for every slice and for the list price. */
export function inCents(pair: Pair): { slices: Record<Slice, number>; list: number } {
  const list = Math.floor(pair.list * 100 + 0.5);
  const cents = SLICES.map((slice) => Math.floor(pair[slice] * 100));
  const lost = SLICES.map((slice, i) => pair[slice] * 100 - cents[i]!);
  // The missing cents go to the slices that lost the most. The higher one on the list wins a tie.
  const order = SLICES.map((_, i) => i).sort((a, b) => lost[b]! - lost[a]! || a - b);
  const missing = list - cents.reduce((a, b) => a + b, 0);
  for (const i of order.slice(0, missing)) cents[i]!++;
  return { slices: Object.fromEntries(SLICES.map((slice, i) => [slice, cents[i]])) as Record<Slice, number>, list };
}
