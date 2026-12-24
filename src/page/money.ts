// One choice, worked out in whole cents. Every amount on the page comes from here, so that no two places differ by a cent.
import { shareCents } from "../model/cents.ts";
import { answer } from "../model/model.ts";
import type { Answer, Settings } from "../model/types.ts";
import { BOXES, cents, type BoxId } from "./boxes.ts";
import { toSettings, type Choice } from "./state.ts";

export interface Money {
  choice: Choice;
  settings: Settings;
  answer: Answer;
  /** From the sole to the collar. They add up to the list price. */
  layers: { id: BoxId; name: string; what: string; cents: number }[];
  /** The list price, and what this same pair would list for under the tariff of 2024. */
  list: number;
  was: number;
  /** What customs takes more than in 2024, and who pays for that. The four add up to it. */
  rise: number;
  pays: { factory: number; shoppers: number; brand: number; store: number };
  /** The average price in the store: the list price without the discount. The layers below the discount add up to it. */
  paid: number;
  /** The duty in percent of the factory's price, cents a pair included. The port fees come on top. */
  percent: number;
  fees: number;
  /** The part of it that came after 2024 or was there on top of the base rate, in points. */
  extra: number;
}

const known = new WeakMap<Choice, Money>();
const add = (list: number[]) => list.reduce((a, b) => a + b, 0);

export function money(choice: Choice): Money {
  const old = known.get(choice);
  if (old) return old;
  const settings = toSettings(choice), found = answer(settings);
  const now = cents(found.after), before = cents(answer(toSettings({ ...choice, day: "2024" })).after);
  // The shoppers' part is the step from one list price to the other, as both are shown. The others are rounded among themselves.
  const list = add(now), was = add(before), shoppers = list - was, { pays } = found.since_2024;
  const others = shareCents([pays.factory, pays.brand, pays.store], pays.factory + pays.brand + pays.store), [factory, brand, store] = others.parts as [number, number, number];
  const rise = shoppers + others.total;
  const { after } = found, extra = add(found.rate.after.extras.map((x) => x.percent));
  const made: Money = {
    choice, settings, answer: found, list, was, rise, extra, paid: list - now.at(-1)!, percent: +((100 * after.duty) / after.factory_price).toFixed(1), fees: Math.round(after.fees * 100),
    layers: BOXES.map(({ id, name, what }, i) => ({ id, name, what, cents: now[i]! })),
    pays: { factory, shoppers, brand, store },
  };
  known.set(choice, made);
  return made;
}
