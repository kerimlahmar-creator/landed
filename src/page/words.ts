// Sentences that have to stay true for every setting.
import type { Answer } from "../model/types.ts";
import { shareCents } from "../model/cents.ts";
import { money } from "./boxes.ts";
import { COUNTRIES, samePair, type Choice } from "./state.ts";

export const percent = (n: number) => `${+n.toFixed(1)}%`;
export const countryName = (id: string) => COUNTRIES.find((c) => c.id === id)!.name;

/** A piece of a sentence: plain text, or { b: text } for an amount. */
export type Piece = string | { b: string };

/** Who pays for the change between the 2024 pair and this one. */
export function whoPays({ pays, bill }: Answer, c: Choice): Piece[] {
  const same = samePair(c);
  const total = bill.total, extra = bill.duty;
  const { parts } = shareCents([pays.shopper, pays.brand + pays.store, pays.factory], total);
  const [shopper, seller, factory] = parts as [number, number, number];
  const would = c.day === "proposed" || c.day === "own";
  const none = (dollars: number) => Math.abs(dollars) < 0.005;
  const b = (cents: number): Piece => (cents === 0 ? "nothing" : { b: money(Math.abs(cents)) });
  const d = (dollars: number): Piece => b(Math.round(dollars * 100));
  if (same && c.day === "2024") return ["This is the pair of 2024, before the new tariffs. Pick another tariff to see who pays for it."];
  if (none(total) && none(extra)) return ["This costs the same as the 2024 pair, so nobody pays more."];

  const out: Piece[] = [];
  if (same) {
    const who = { "2024": "", "2025-10": "The October 2025 tariff took", today: "Today’s tariff takes", proposed: "The proposed tariff would take", own: "Your tariff would take" }[c.day];
    out.push(`${who} `, d(extra), ` ${extra > 0 ? "more" : "less"} than in 2024. `);
  } else {
    out.push(`This pair ${would ? "would cost" : "costs"} `, d(total), ` ${total > 0 ? "more" : "less"} to make and bring in than the 2024 knit pair from Vietnam`);
    if (none(extra)) out.push(". The tariff on it is the same. ");
    else if (none(extra - total)) out.push(total > 0 ? ", all of it tariff. " : ", all because of a lower tariff. ");
    else if (extra > 0 && total > extra) out.push(". ", d(extra), " of that is tariff. ");
    else out.push(`, ${extra > 0 === total > 0 ? "with" : "even with"} `, d(extra), ` ${extra > 0 ? "more" : "less"} tariff. `);
  }
  const past = same && c.day === "2025-10";
  type Verb = [string, string, string];
  const say = (n: number, up: Verb, down: Verb, many = false) => {
    const [plain, one, was] = n >= 0 ? up : down;
    return would ? `would ${plain}` : past ? was : many ? plain : one;
  };
  const pay: Verb = ["pay", "pays", "paid"], save: Verb = ["save", "saves", "saved"], gain: Verb = ["gain", "gains", "gained"];
  if (total > 0 && shopper >= 0 && seller >= 0 && factory >= 0) {
    // after a second amount, "of it" would point at the wrong one
    const plain = same || none(extra - total);
    out.push(...(plain ? ["The shopper "] : ["Of the ", d(total), ", the shopper "]), `${say(1, pay, save)} `, b(shopper), plain ? " of it, " : ", ", "the brand and the store ", b(seller), ", and the factory ", b(factory), ".");
  } else {
    out.push(`The shopper ${say(shopper, pay, save)} `, b(shopper), `, the brand and the store ${say(seller, pay, save, true)} `, b(seller), `, and the factory ${say(factory, pay, gain)} `, b(factory), ".");
  }
  return out;
}

/** "sports shoe with a textile upper", the way the tariff schedule sees the pair. */
export function inLaw(c: Choice): string {
  if (c.upper === "leather") return "men’s leather shoe";
  if (c.upper === "plastic") return c.band ? "plastic shoe with rubber up the side" : "plastic shoe";
  return `${c.use === "sport" ? "sports" : "everyday"} shoe with a textile upper`;
}

/** What a word may not say: a box for somebody who loses money. */
export function losses(names: string[], cents: number[]): string | null {
  const lost = cents.map((x, i) => (x < 0 ? `the ${names[i]!.toLowerCase()} loses ${money(-x)}` : "")).filter(Boolean);
  if (!lost.length) return null;
  const list = lost.length === 1 ? lost[0]! : `${lost.slice(0, -1).join(", ")} and ${lost.at(-1)}`;
  return `At this tariff ${list} on every pair. A loss has no box, so the stack stands taller than the price.`;
}
