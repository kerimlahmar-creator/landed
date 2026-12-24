// Sentences that have to stay true for every setting. docs/SPEC.md, 3.7.
import duties from "../../data/duties.json" with { type: "json" };
import { shareCents } from "../model/cents.ts";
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
  const why = (["pay", "shipping", "tariff"] as const).map((what, i) => [what, parts[i]!] as const).filter(([, n]) => n !== 0);
  return [
    `${pair} `, amount(total), ` ${total > 0 ? "more" : "less"} once it was through customs than ${other}: `,
    ...why.flatMap(([what, n], i): Piece[] => [i === 0 ? "" : i === why.length - 1 ? " and " : ", ", amount(n), ` ${n > 0 ? "more" : "less"} for ${what}`]),
    ". ",
  ];
}

const NAMES = { "2025-10": "The October 2025 tariff", today: "Today’s tariff", proposed: "The proposed tariff", own: "Your tariff" };

/** The first words about the tariff: how much more it takes than in 2024. */
function begins({ choice: c, rise }: Money): Piece[] {
  const past = c.day === "2025-10", would = c.day === "proposed" || c.day === "own";
  if (rise === 0) return [`${NAMES[c.day as keyof typeof NAMES]} ${past ? "was" : would ? "would be" : "is"} the same as in 2024, so nobody pays more.`];
  return [`${NAMES[c.day as keyof typeof NAMES]} ${past ? "took" : would ? "would take" : "takes"} ${c.day === "proposed" && rise > 0 ? "up to " : ""}`, amount(rise), ` ${rise > 0 ? "more" : "less"} than in 2024. `];
}

/** The shares are what the visitor assumes, so every sentence that rests on them starts with "if". */
function assumed({ choice: c, rise }: Money): string {
  const now = c.day === "today", up = rise > 0;
  const takes = up ? (now ? "takes" : "took") : now ? "keeps" : "kept", pay = up ? (now ? "pay" : "paid") : now ? "get" : "got";
  const part = c.shopper === 0 ? "none" : c.shopper === 100 ? "all" : `${c.shopper}%`;
  return c.factory === 0 ? `If shoppers ${pay} ${part} of that` : `If the factory ${takes} ${c.factory}% of that and shoppers ${pay} ${part} of the rest`;
}

/** Two sentences for the first screen. */
export function short(m: Money): Piece[] {
  if (m.choice.day === "2024") return ["This is the price of 2024, before the new tariffs."];
  if (m.rise === 0) return begins(m);
  const goes = m.choice.day === "today" ? "goes" : m.choice.day === "2025-10" ? "went" : "would go";
  return [...begins(m), `${assumed(m)}, the list price `, ...(m.list === m.was ? [`stays at `, { b: usd(m.was) }] : [`${goes} from `, { b: usd(m.was) }, " to ", { b: usd(m.list) }]), "."];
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
  if (up) out.push(" Studies of other goods put the shoppers’ part anywhere from ", cents(pays_low_share.shopper), " to ", cents(pays_high_share.shopper), ".");
  if (past) {
    // The Supreme Court struck down the tariffs that were set under IEEPA, an emergency law.
    const back = rate.after.extras.filter((x) => x.name.includes("(IEEPA)")).reduce((sum, x) => sum + x.percent, 0);
    if (back > 0) out.push(" The Supreme Court has since struck down what was new in it. Importers can claim ", cents((after.factory_price * back) / 100), " a pair back. Shoppers can’t.");
  }
  return out;
}

export const whoPays = (m: Money): Piece[] => [...in2024(m), ...since2024(m)];

/** The other rate that the notice of the proposal names. */
export function otherProposal(c: Choice): string {
  const { percent: rate, agreement } = duties.proposed.other[c.country];
  return `The notice says “up to”. It also names ${rate}% for ${countryName(c.country)}${agreement ? ", if it signs an agreement" : " as an alternative"}.`;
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
