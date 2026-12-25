// Sentences that have to stay true for every setting. docs/SPEC.md, 3.7.
import duties from "../../data/duties.json" with { type: "json" };
import { LOWEST_FOUND } from "../model/model.ts";
import { usd } from "./boxes.ts";
import type { Money } from "./money.ts";
import { COUNTRIES, OPENS, type Choice } from "./state.ts";

export const percent = (n: number) => `${+n.toFixed(1)}%`;
export const countryName = (id: string) => COUNTRIES.find((c) => c.id === id)!.name;

/** A piece of a sentence: plain text, or { b: text } for an amount. */
export type Piece = string | { b: string };
const amount = (cents: number): Piece => (cents === 0 ? "nothing" : { b: usd(Math.abs(cents)) });

const NAMES = { "2025-10": "The tariff of October 2025", today: "The tariff of December 2026", proposed: "The proposed tariff", own: "Your tariff" };

/** The first words about the tariff: how much more it takes than in 2024. */
function begins({ choice: c, rise, percent: rate }: Money): Piece[] {
  const past = c.day === "2025-10", would = c.day === "proposed" || c.day === "own";
  if (rise === 0) return [`${NAMES[c.day as keyof typeof NAMES]} ${past ? "was" : would ? "would be" : "is"} the same as in 2024${c.day === "own" ? `, when this pair already paid ${percent(rate)}` : ""}, so nobody ${past ? "paid" : would ? "would pay" : "pays"} more.`];
  return [`${NAMES[c.day as keyof typeof NAMES]} ${past ? "took" : would ? "would take" : "takes"} ${c.day === "proposed" && rise > 0 ? "up to " : ""}`, amount(rise), ` ${rise > 0 ? "more" : "less"} than in 2024. `];
}

/** The shares are what the visitor assumes, so every sentence that rests on them starts with "if". */
function assumed({ choice: c, rise }: Money): string {
  const now = c.day === "today", up = rise > 0;
  const pays = up ? (now ? "pays" : "paid") : now ? "gets" : "got", pay = up ? (now ? "pay" : "paid") : now ? "get" : "got";
  const part = c.shopper === 0 ? "none" : c.shopper === 100 ? "all" : `${c.shopper}%`;
  return c.factory === 0 ? `If shoppers ${pay} ${part} of that` : `If the factory ${pays} ${c.factory}% of that and shoppers ${part} of the rest`;
}

const MOST = { store: "If they buy it in a store, the store gets the biggest part", brand: "The brand gets the biggest part", tariff: "US customs gets the biggest part", materials: "Materials are the biggest part", factory: "The factory gets the biggest part" };
/** The first screen in words: what people pay, and who gets the most of it. The workers' part is only for the people on the production line, and it is what they cost the factory, not what they take home. */
export function holds(m: Money): Piece[] {
  const of = (id: string) => m.layers.find((l) => l.id === id)!, most = (Object.keys(MOST) as (keyof typeof MOST)[]).reduce((a, b) => (of(b).cents > of(a).cents ? b : a));
  return ["People pay ", { b: usd(m.paid) }, ` for this pair on average. ${MOST[most]}, `, amount(of(most).cents), ". The people who put it together cost ", amount(of("workers").cents), "."];
}
/** And what the tariff does to it: how much of it the visitor pays, what that does to the tag, and who pays the rest. */
export function short(m: Money): Piece[] {
  const { choice: c, rise, pays } = m;
  if (c.day === "2024") return ["This is the price of 2024, before the new tariffs."];
  if (rise === 0) return begins(m);
  const does = (is: string, was: string, would: string) => (c.day === "today" ? is : c.day === "2025-10" ? was : would), up = rise > 0;
  const pay = up ? does("pay", "paid", "would pay") : does("save", "saved", "would save"), rest = Math.abs(rise) - Math.abs(pays.shoppers);
  const sellers = pays.brand !== 0 || pays.store !== 0, others = pays.factory === 0 ? "The brand and the store" : sellers ? "The factory, the brand and the store" : "The factory";
  const theirs = others === "The factory" && c.day === "today" ? `${pay}s` : pay;
  const usual = c.factory === OPENS.factory && c.shopper === OPENS.shopper;
  return [
    ...begins(m), `If it splits the way ${usual ? "the US budget office assumes" : "you set it below"}, `,
    ...(pays.shoppers === 0 ? [`the price ${does("stays", "stayed", "would stay")} the same.`] : [`you ${pay} `, amount(pays.shoppers), ` of that, so the tag ${does("goes", "went", "would go")} from `, { b: usd(c.price * 100).replace(".00", "") }, " to ", { b: usd(m.list) }, up ? ` and the shoe ${does("runs", "ran", "would run")} over.` : `, and the shoe ${does("isn’t", "wasn’t", "wouldn’t be")} full.`]),
    ...(rest > 0 ? [` ${others} ${theirs} ${pays.shoppers === 0 ? "it" : "the rest"}.`] : []),
  ];
}

/** What the tariff did to this pair since 2024, and who pays for that if the shares are as set. */
export function whoPays(m: Money): Piece[] {
  const { choice: c, rise, pays, answer: { since_2024, after, rate } } = m;
  if (c.day === "2024") return ["This is the pair of 2024, before the new tariffs. Pick another tariff to see who pays for it."];
  const { pays_low_share, pays_high_share } = since_2024;
  if (rise === 0) return begins(m);
  const past = c.day === "2025-10", up = rise > 0, sellers = pays.brand + pays.store;
  const comes = c.day === "today" ? "it comes to" : past ? "it came to" : "it would come to";

  const out: Piece[] = [...begins(m), `${assumed(m)}, ${comes} `];
  if (c.factory === 0) out.push(amount(pays.shoppers), " for them and ", amount(sellers), " for the brand and the store.");
  else out.push(amount(pays.factory), " for the factory, ", amount(pays.shoppers), " for shoppers, and ", amount(sellers), " for the brand and the store.");

  const cents = (n: number) => amount(Math.round(n * 100));
  if (up) out.push(` At ${Math.round(100 * LOWEST_FOUND)}%, the lowest result below, shoppers ${past ? "would have paid" : "would pay"} `, cents(pays_low_share.shopper), ", and at 100% ", cents(pays_high_share.shopper), ".");
  if (up && c.day === "own") out.push(` Read this as a tariff on every country. If only ${countryName(c.country)} paid it, brands would order elsewhere, and shops couldn’t raise prices as much.`);
  if (!up) out.push(" But prices in shops come down more slowly than they go up, so shoppers may get less than that, or get it later.");
  if (c.day === "today") out.push(" At the end of 2026 a US court was still deciding whether what is new in it is legal.");
  if (past) {
    // The Supreme Court struck down the tariffs that were set under IEEPA, an emergency law.
    const back = rate.after.extras.filter((x) => x.name.includes("(IEEPA)")).reduce((sum, x) => sum + x.percent, 0);
    if (back > 0) out.push(" The Supreme Court has since struck down what was new in it. Importers can claim ", cents((after.factory_price * back) / 100), " a pair back. Shoppers can’t claim it from customs, but some are suing brands for it.");
  }
  return out;
}

/** Who proposed it, and the other rate that the notice names. */
export function otherProposal(c: Choice): Piece[] {
  const { percent: rate, agreement } = duties.proposed.other[c.country];
  return [`The US Trade Representative proposed it on November 25, 2026, and it isn’t in force. The notice says “up to”. It also names ${rate}% for ${countryName(c.country)}${agreement ? ", if it signs an agreement" : " as an alternative"}.`];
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
