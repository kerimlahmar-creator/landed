// The thirteen slices of the model, poured into the eight layers of the shoe.
import { inCents } from "../model/cents.ts";
import type { Pair, Slice } from "../model/types.ts";

export type BoxId = "materials" | "workers" | "factory" | "shipping" | "tariff" | "brand" | "store" | "discount";
interface Box { id: BoxId; name: string; slices: Slice[]; what: string }

/** From the sole to the collar. */
export const BOXES: Box[] = [
  { id: "materials", name: "Materials", slices: ["materials"], what: "All you can touch" },
  { id: "workers", name: "Workers", slices: ["workers"], what: "Who make the shoe" },
  { id: "factory", name: "Factory", slices: ["running", "factory_profit"], what: "Machines, office, profit" },
  { id: "shipping", name: "Shipping", slices: ["freight"], what: "By sea, insured" },
  { id: "tariff", name: "US tariff", slices: ["duty", "fees"], what: "With port fees" },
  { id: "brand", name: "Brand", slices: ["brand_costs", "brand_tax", "brand_profit"], what: "Ads, offices, tax, profit" },
  { id: "store", name: "Store", slices: ["store_costs", "store_profit"], what: "Staff, rent, profit" },
  { id: "discount", name: "Average discount", slices: ["discount"], what: "Nobody gets this" },
];

const add = (list: number[]) => list.reduce((a, b) => a + b, 0);
export const dollars = (pair: Pair): number[] => BOXES.map((b) => add(b.slices.map((s) => pair[s])));
export const cents = (pair: Pair): number[] => {
  const { slices } = inCents(pair);
  return BOXES.map((b) => add(b.slices.map((s) => slices[s])));
};
export const usd = (c: number) => `${c < 0 ? "−" : ""}$${(Math.abs(c) / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
