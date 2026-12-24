// The thirteen slices of the model, packed into the eight boxes of the picture.
import { inCents } from "../model/cents.ts";
import type { Pair, Ranges, Slice } from "../model/types.ts";

export type BoxId = "materials" | "workers" | "factory" | "shipping" | "tariff" | "brand" | "store" | "discount";
interface Box { id: BoxId; word: string; name: string; slices: Slice[]; what: string }

/** From the bottom of the stack to the top. */
export const BOXES: Box[] = [
  { id: "materials", word: "MATERIALS", name: "Materials", slices: ["materials"], what: "All you can touch" },
  { id: "workers", word: "WORKERS", name: "Workers", slices: ["workers"], what: "Who make the shoe" },
  { id: "factory", word: "FACTORY", name: "Factory", slices: ["running", "factory_profit"], what: "Machines, office, profit" },
  { id: "shipping", word: "", name: "Shipping", slices: ["freight"], what: "By sea, insured" },
  { id: "tariff", word: "TARIFF", name: "US tariff", slices: ["duty", "fees"], what: "With port fees" },
  { id: "brand", word: "BRAND", name: "Brand", slices: ["brand_costs", "brand_tax", "brand_profit"], what: "Ads, offices, tax, profit" },
  { id: "store", word: "STORE", name: "Store", slices: ["store_costs", "store_profit"], what: "Staff, rent, profit" },
  { id: "discount", word: "DISCOUNT", name: "Average discount", slices: ["discount"], what: "Nobody gets this" },
];

const add = (list: number[]) => list.reduce((a, b) => a + b, 0);
export const dollars = (pair: Pair): number[] => BOXES.map((b) => add(b.slices.map((s) => pair[s])));
export const cents = (pair: Pair): number[] => {
  const { slices } = inCents(pair);
  return BOXES.map((b) => add(b.slices.map((s) => slices[s])));
};
/** The likely range of a box. Only for boxes that are one slice, or where one slice hardly moves: sums of ranges are too wide. */
export const likely = (ranges: Ranges["after"], id: BoxId) => {
  const box = BOXES.find((b) => b.id === id)!;
  return box.slices.length === 1 ? ranges[box.slices[0]!] : null;
};

export const money = (c: number) => `${c < 0 ? "−" : ""}$${(Math.abs(c) / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
export const plain = (c: number) => `${c < 0 ? "−" : ""}${(Math.abs(c) / 100).toFixed(2)}`;
