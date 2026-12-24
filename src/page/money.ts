// One choice, worked out in whole cents. Every amount on the page comes from here, so that no two places differ by a cent.
import { shareCents } from "../model/cents.ts";
import { answer } from "../model/model.ts";
import type { Answer, Settings } from "../model/types.ts";
import { BOXES, cents, type BoxId } from "./boxes.ts";
import { fit, toSettings, type Choice } from "./state.ts";

export interface Money {
  choice: Choice;
  settings: Settings;
  answer: Answer;
  /** From the sole to the collar. They add up to the list price. */
  layers: { id: BoxId; name: string; what: string; cents: number }[];
  /** The list price. In 2024 it was what the visitor set. */
  list: number;
  /** What customs takes more than in 2024, and who pays for that. The four add up to it. */
  rise: number;
  pays: { factory: number; shoppers: number; brand: number; store: number };
  /** The average price in the store: the list price without the discount. The layers below the discount add up to it. */
  paid: number;
  /** The duty in percent of the factory's price, cents a pair included. The port fees come on top. */
  percent: number;
  fees: number;
  /** The part of it on top of the base rate, in points, and the base rate with its cents. */
  extra: number;
  base: number;
}

const known = new WeakMap<Choice, Money>();
const add = (list: number[]) => list.reduce((a, b) => a + b, 0);

export function money(choice: Choice): Money {
  const old = known.get(choice);
  if (old) return old;
  const settings = toSettings(choice), found = answer(settings), now = cents(found.after);
  // The shoppers' part is the step from the price of 2024 to this one, as both are shown. The others are rounded among themselves.
  const list = add(now), shoppers = list - choice.price * 100, { pays } = found;
  const others = shareCents([pays.factory, pays.brand, pays.store], pays.factory + pays.brand + pays.store), [factory, brand, store] = others.parts as [number, number, number];
  const rise = shoppers + others.total;
  const { after } = found, extra = add(found.rate.after.extras.map((x) => x.percent)), percent = (100 * after.duty) / after.factory_price;
  const made: Money = {
    choice, settings, answer: found, list, rise, extra, paid: list - now.at(-1)!, percent: +percent.toFixed(1), base: +(percent - extra).toFixed(1), fees: Math.round(after.fees * 100),
    layers: BOXES.map(({ id, name, what }, i) => ({ id, name, what, cents: now[i]! })),
    pays: { factory, shoppers, brand, store },
  };
  known.set(choice, made);
  return made;
}

/** The points on top of the base rate that make up this whole rate. Where a pair owes cents too, the base rate moves a little with the factory's price, so it looks again. */
export function pointsFor(choice: Choice, whole: number): number {
  let points = fit("own", whole - money(choice).base);
  for (let i = 0; i < 3; i++) points = fit("own", whole - money({ ...choice, day: "own", own: points }).base);
  return points;
}
