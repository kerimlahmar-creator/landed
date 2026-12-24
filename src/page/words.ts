// Sentences that have to stay true for every setting. docs/SPEC.md, 3.7.
import duties from "../../data/duties.json" with { type: "json" };
import { shareCents } from "../model/cents.ts";
import type { Answer } from "../model/types.ts";
import { money } from "./boxes.ts";
import { COUNTRIES, samePair, type Choice } from "./state.ts";

export const percent = (n: number) => `${+n.toFixed(1)}%`;
export const countryName = (id: string) => COUNTRIES.find((c) => c.id === id)!.name;

/** A piece of a sentence: plain text, or { b: text } for an amount. */
export type Piece = string | { b: string };
const amount = (cents: number): Piece => (cents === 0 ? "nothing" : { b: money(Math.abs(cents)) });

/** The way from the knit sports pair of Vietnam to this pair, both in 2024. It compares two shoes, so nobody "pays" for it. */
export function in2024({ bill, since_2024 }: Answer, c: Choice): Piece[] {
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

/** What the tariff did to this pair since 2024, and who pays for that if the shares are as set. */
export function since2024({ since_2024, after, rate }: Answer, c: Choice): Piece[] {
  if (c.day === "2024") return [samePair(c) ? "This is the pair of 2024, before the new tariffs. Pick another tariff to see who pays for it." : "Pick another tariff to see who pays for a change in it."];
  const { bill, pays, pays_low_share, pays_high_share } = since_2024;
  const { parts, total } = shareCents([pays.factory, pays.shopper, pays.brand + pays.store], bill.total);
  const [factory, shopper, sellers] = parts as [number, number, number];
  const past = c.day === "2025-10", would = c.day === "proposed" || c.day === "own", up = total > 0;
  if (total === 0) return [`${NAMES[c.day]} ${past ? "was" : would ? "would be" : "is"} the same as in 2024, so nobody pays more.`];

  const out: Piece[] = [`${NAMES[c.day]} ${past ? "took" : would ? "would take" : "takes"} ${c.day === "proposed" && up ? "up to " : ""}`, amount(total), ` ${up ? "more" : "less"} than in 2024. `];
  // The shares are what the visitor assumes, so this starts with "if".
  const now = !past && !would;
  const takes = up ? (now ? "takes" : "took") : now ? "keeps" : "kept", pay = up ? (now ? "pay" : "paid") : now ? "get" : "got";
  const part = c.shopper === 0 ? "none" : c.shopper === 100 ? "all" : `${c.shopper}%`;
  const comes = now ? "it comes to" : past ? "it came to" : "it would come to";
  if (c.factory === 0) out.push(`If shoppers ${pay} ${part} of that, ${comes} `, amount(shopper), " for them and ", amount(sellers), " for the brand and the store.");
  else out.push(`If the factory ${takes} ${c.factory}% of that and shoppers ${pay} ${part} of the rest, ${comes} `, amount(factory), " for the factory, ", amount(shopper), " for shoppers, and ", amount(sellers), " for the brand and the store.");

  const cents = (n: number) => amount(Math.round(n * 100));
  if (up) out.push(" Studies of other goods put the shoppers’ part anywhere from ", cents(pays_low_share.shopper), " to ", cents(pays_high_share.shopper), ".");
  if (past) {
    // The Supreme Court struck down the tariffs that were set under IEEPA, an emergency law.
    const back = rate.after.extras.filter((x) => x.name.includes("(IEEPA)")).reduce((sum, x) => sum + x.percent, 0);
    if (back > 0) out.push(" The Supreme Court has since struck down what was new in it. Importers can claim ", cents((after.factory_price * back) / 100), " a pair back. Shoppers can’t.");
  }
  return out;
}

export const whoPays = (a: Answer, c: Choice): Piece[] => [...in2024(a, c), ...since2024(a, c)];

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

/** Who loses money on every pair. A bar can't draw that, so it has to be said. */
export function losses({ after }: Answer): string | null {
  const lost = ([["factory", after.factory_profit], ["brand", after.brand_profit], ["store", after.store_profit]] as const)
    .map(([who, dollars]) => [who, Math.round(dollars * 100)] as const)
    .filter(([, cents]) => cents < 0)
    .map(([who, cents]) => `the ${who} loses ${money(-cents)}`);
  if (!lost.length) return null;
  return `With these settings ${lost.length === 1 ? lost[0] : `${lost.slice(0, -1).join(", ")} and ${lost.at(-1)}`} on every pair.`;
}
