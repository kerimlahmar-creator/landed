// Sentences that have to stay true for every setting. docs/SPEC.md, 3.7.
import duties from "../../data/duties.json" with { type: "json" };
import { shareCents } from "../model/cents.ts";
import { LOWEST_FOUND } from "../model/model.ts";
import { usd } from "./boxes.ts";
import type { Money } from "./money.ts";
import { COUNTRIES, samePair, type Choice } from "./state.ts";

export const percent = (n: number) => `${+n.toFixed(1)}%`;
export const countryName = (id: string) => COUNTRIES.find((c) => c.id === id)!.name;

/** A piece of a sentence: plain text, or { b: text } for an amount. */
export type Piece = string | { b: string };
const amount = (cents: number): Piece => (cents === 0 ? "nothing" : { b: usd(Math.abs(cents)) });

/** The way from the knit sports pair of Vietnam to this pair, both in 2024. It compares two shoes, so nobody "pays" for it. */
export function in2024({ choice: c, answer: { bill, since_2024 } }: Money): Piece[] {
  if (samePair(c)) return [];
  const { parts, total } = shareCents([bill.making, bill.freight, bill.duty - since_2024.bill.duty], bill.total - since_2024.bill.total);
  if (c.country === "VNM") {
    // Knit, plastic and leather cost the same to make here, so only the tariff can differ.
    if (total === 0) return ["In 2024 the tariff on this pair was the same as on a knit sports pair. "];
    return ["In 2024 the tariff on this pair was ", amount(total), ` ${total > 0 ? "higher" : "lower"} than on a knit sports pair. `];
  }
  const pair = `In 2024, this pair from ${countryName(c.country)} cost`;
  const other = c.upper === "textile" && c.use === "sport" ? "one from Vietnam" : "a knit sports pair from Vietnam";
  if (total === 0) return [`${pair} the same once it was through customs as ${other}. `];
  const why = (["pay", "shipping", "the tariff"] as const).map((what, i) => [what, parts[i]!] as const).filter(([, n]) => n !== 0);
  return [
    `${pair} `, amount(total), ` ${total > 0 ? "more" : "less"} once it was through customs than ${other}: `,
    ...why.flatMap(([what, n], i): Piece[] => [i === 0 ? "" : i === why.length - 1 ? " and " : ", ", amount(n), ` ${n > 0 ? "more" : "less"} for ${what}`]),
    `. That compares two shoes, and nobody is charged for it.${total > 0 ? " A brand would rather order where it costs less." : ""} `,
  ];
}

const NAMES = { "2025-10": "The tariff of October 2025", today: "The tariff of December 2026", proposed: "The proposed tariff", own: "Your tariff" };

/** The first words about the tariff: how much more it takes than in 2024. */
function begins({ choice: c, rise }: Money): Piece[] {
  const past = c.day === "2025-10", would = c.day === "proposed" || c.day === "own";
  if (rise === 0) return [`${NAMES[c.day as keyof typeof NAMES]} ${past ? "was" : would ? "would be" : "is"} the same as in 2024, so nobody ${past ? "paid" : would ? "would pay" : "pays"} more.`];
  return [`${NAMES[c.day as keyof typeof NAMES]} ${past ? "took" : would ? "would take" : "takes"} ${c.day === "proposed" && rise > 0 ? "up to " : ""}`, amount(rise), ` ${rise > 0 ? "more" : "less"} than in 2024. `];
}

/** The shares are what the visitor assumes, so every sentence that rests on them starts with "if". */
function assumed({ choice: c, rise }: Money): string {
  const now = c.day === "today", up = rise > 0;
  const pays = up ? (now ? "pays" : "paid") : now ? "gets" : "got", pay = up ? (now ? "pay" : "paid") : now ? "get" : "got";
  const part = c.shopper === 0 ? "none" : c.shopper === 100 ? "all" : `${c.shopper}%`;
  return c.factory === 0 ? `If shoppers ${pay} ${part} of that` : `If the factory ${pays} ${c.factory}% of that and shoppers ${part} of the rest`;
}

const MOST = { store: "If you buy it in a store, the store gets the most", brand: "The brand gets the most", tariff: "US customs gets the most", materials: "Materials cost the most", factory: "The factory gets the most" };
/** The first screen in words: who gets the money. The workers' part is what their work costs the factory, and not what they take home. */
export function holds(m: Money): Piece[] {
  const of = (id: string) => m.layers.find((l) => l.id === id)!, most = (Object.keys(MOST) as (keyof typeof MOST)[]).reduce((a, b) => (of(b).cents > of(a).cents ? b : a));
  return ["This shoe holds your ", { b: usd(m.choice.price * 100).replace(".00", "") }, `. ${MOST[most]}, `, amount(of(most).cents), ". The work of making it costs ", amount(of("workers").cents), "."];
}
/** And what the tariff does to it, with the two shares as they are set. */
export function short(m: Money): Piece[] {
  const { choice: c, rise, pays } = m, own = samePair(c);
  // the $120 belongs to a knit sports pair from Vietnam. Any other pair had its own price in 2024
  const its: Piece[] = own ? [] : ["In 2024 this pair would have listed at ", amount(m.was), ". "];
  if (c.day === "2024") return own ? ["This is the price of 2024, before the new tariffs."] : ["In 2024 this pair would have listed at ", amount(m.was), "."];
  if (rise === 0) return [...its, ...begins(m)];
  const now = c.day === "today", past = c.day === "2025-10", up = rise > 0, does = (is: string, was: string, would: string) => (now ? is : past ? was : would);
  const goes: Piece[] = m.list === m.was ? [`the list price ${does("stays", "stayed", "would stay")} at `, { b: usd(m.was) }]
    : own ? (up ? [amount(pays.shoppers), ` ${does("runs", "ran", "would run")} over the top`] : ["the shoe ", does("is", "was", "would be"), " ", amount(pays.shoppers), " short of full"])
    : [`it ${up ? does("adds", "added", "would add") : does("takes", "took", "would take")} `, amount(pays.shoppers), up ? " to that" : " off that"];
  return [...its, ...begins(m), `${assumed(m)}, `, ...goes, "."];
}

/** What the tariff did to this pair since 2024, and who pays for that if the shares are as set. */
export function since2024(m: Money): Piece[] {
  const { choice: c, rise, pays, answer: { since_2024, after, rate } } = m;
  if (c.day === "2024") return [samePair(c) ? "This is the pair of 2024, before the new tariffs. Pick another tariff to see who pays for it." : "Pick another tariff to see who pays for a change in it."];
  const { pays_low_share, pays_high_share } = since_2024;
  if (rise === 0) return begins(m);
  const past = c.day === "2025-10", up = rise > 0, sellers = pays.brand + pays.store;
  const comes = c.day === "today" ? "it comes to" : past ? "it came to" : "it would come to";

  const out: Piece[] = [...begins(m), `${assumed(m)}, ${comes} `];
  if (c.factory === 0) out.push(amount(pays.shoppers), " for them and ", amount(sellers), " for the brand and the store.");
  else out.push(amount(pays.factory), " for the factory, ", amount(pays.shoppers), " for shoppers, and ", amount(sellers), " for the brand and the store.");

  const cents = (n: number) => amount(Math.round(n * 100));
  if (up) out.push(` At ${Math.round(100 * LOWEST_FOUND)}%, the lowest result below, shoppers ${past ? "would have paid" : "would pay"} `, cents(pays_low_share.shopper), ", and at 100% ", cents(pays_high_share.shopper), ".");
  if (c.day === "own") out.push(` Read this as a tariff on every country. If only ${countryName(c.country)} paid it, brands would order elsewhere, and shops couldn’t raise prices as much.`);
  if (past) {
    // The Supreme Court struck down the tariffs that were set under IEEPA, an emergency law.
    const back = rate.after.extras.filter((x) => x.name.includes("(IEEPA)")).reduce((sum, x) => sum + x.percent, 0);
    if (back > 0) out.push(" The Supreme Court has since struck down what was new in it. Importers can claim ", cents((after.factory_price * back) / 100), " a pair back. Shoppers can’t.");
  }
  return out;
}

export const whoPays = (m: Money): Piece[] => [...in2024(m), ...since2024(m)];

/** The other rate that the notice of the proposal names. */
export function otherProposal(c: Choice): Piece[] {
  const { percent: rate, agreement } = duties.proposed.other[c.country];
  return [`The US Trade Representative proposed it on November 25, 2026, and it isn’t in force. The notice says “up to”. It also names ${rate}% for ${countryName(c.country)}${agreement ? ", if it signs an agreement" : " as an alternative"}.`];
}

/** "sports shoe with a textile upper", the way the tariff schedule sees the pair. */
export function inLaw(c: Choice): string {
  if (c.upper === "leather") return "men’s leather shoe";
  if (c.upper === "plastic") return c.band ? "plastic shoe with rubber up the side" : "plastic shoe";
  return `${c.use === "sport" ? "sports" : "everyday"} shoe with a textile upper`;
}

/** Who loses money on every pair. A layer can't show that, so it has to be said. */
export function losses({ answer: { after } }: Money): string | null {
  const lost = ([["factory", after.factory_profit], ["brand", after.brand_profit], ["store", after.store_profit]] as const)
    .map(([who, dollars]) => [who, Math.round(dollars * 100)] as const)
    .filter(([, cents]) => cents < 0)
    .map(([who, cents]) => `the ${who} loses ${usd(-cents)}`);
  if (!lost.length) return null;
  return `With these settings ${lost.length === 1 ? lost[0] : `${lost.slice(0, -1).join(", ")} and ${lost.at(-1)}`} on every pair.`;
}

/** What shoppers would pay if the brand and the store kept their markups in percent. The model can't do that, so it has to be said. docs/SPEC.md, 3.7. */
export function percentMarkups({ rise, answer: { since_2024 } }: Money): Piece[] {
  if (rise <= 0) return [];
  return ["If the brand and the store kept their markups in percent instead, the ", amount(rise), " would cost shoppers ", { b: usd(Math.round(since_2024.percent_markups * 100)) }, "."];
}
