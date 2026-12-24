// Everything on the page that holds a number, as HTML. The build writes these into index.html with the values at the start,
// so the page reads without JavaScript. When a choice changes, the page calls the same functions again and patches what differs.
import { DYES, INK, LINES, toLight } from "../glass/dyes.ts";
import { across } from "../glass/tube.ts";
import { shareCents } from "../model/cents.ts";
import { rangeOf } from "../model/model.ts";
import { studies as found } from "../model/numbers.ts";
import { BOXES, usd } from "./boxes.ts";
import { inside } from "./details.ts";
import type { Money } from "./money.ts";
import { BANDS, COUNTRIES, DAYS, UPPERS, USES, type Choice } from "./state.ts";
import { holds, losses, otherProposal, short, whoPays, type Piece } from "./words.ts";

const safe = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;").replace(/'/g, "’");
const say = (pieces: Piece[]) => pieces.map((p) => (typeof p === "string" ? safe(p) : `<b>${p.b}</b>`)).join("");
export const round = (cents: number) => usd(cents).replace(".00", "");

// ---------- choices ----------
export const PICKS = { price: "List price in 2024", upper: "Made of", use: "Made for", band: "Rubber edge", country: "Made in", day: "US tariff" } as const;
export type PickId = keyof typeof PICKS;
const PRICES = [40, 60, 80, 100, 120, 140, 160, 180, 200];
export const options = (id: PickId, now: Choice): { id: string; name: string }[] => {
  if (id === "price") return [...new Set([...PRICES, now.price])].sort((a, b) => a - b).map((p) => ({ id: `${p}`, name: `$${p}` }));
  const list: { id: unknown; name: string }[] = { upper: UPPERS, use: USES, band: BANDS, country: COUNTRIES, day: DAYS }[id];
  return list.map((x) => ({ id: String(x.id), name: x.name }));
};
/** A choice. Without JavaScript it is just the word. */
const pick = (id: PickId, { choice }: Money) => `<span class="pick" data-pick="${id}">${options(id, choice).find((o) => o.id === String(choice[id]))!.name}</span>`;

export const choices = (m: Money) =>
  (["price", "country", "upper", "use", "band", "day"] as const)
    // the law asks about use only for textile, and about rubber only for plastic
    .map((id) => `<div${(id === "use" && m.choice.upper !== "textile") || (id === "band" && m.choice.upper !== "plastic") ? " hidden" : ""}><dt>${PICKS[id]}</dt><dd>${pick(id, m)}</dd></div>`)
    .join("")
  + (m.choice.upper === "leather" ? '<div class="off"><dt>Made for</dt><dd>any use</dd></div>' : ""); // so that the row keeps its places

// ---------- the shoe ----------
export const SPILLED = "Runs over the top", MISSING = "Missing at the top";
/** What the rate is taken on. Beside the factory's own $9.91 it would look like bad arithmetic without that. */
export const rate = (m: Money, extra = 1) => `<b>${m.percent}%</b> of the ${usd(Math.round(m.answer.after.factory_price * 100))} the factory is paid${extra === 0 ? ". This is the base rate" : ""}`;
/** The rows beside the shoe, the first to be paid first. */
export function list(m: Money): string {
  const more: Partial<Record<string, string>> = { materials: ` ${pick("upper", m)}<small>Changes only the tariff</small>`, factory: ` in ${pick("country", m)}`, tariff: ` ${pick("day", m)}` };
  const over = m.list - m.choice.price * 100;
  return [
    ...m.layers.map((l, i) => `<li class="row ${l.id}" style="--i:${i}"><span class="name">${l.name}${more[l.id] ?? ""}</span><b>${usd(l.cents)}</b></li>${l.id === "tariff" ? `<li id="knob"><div class="rail"><input id="slide" type="range" min="0" max="200" step="1" aria-label="Your own tariff"></div><p id="share">${rate(m)}</p></li>` : ""}`),
    `<li class="row total"><span class="name">List price</span><b>${usd(m.list)}</b></li>`,
    `<li class="row over"><span class="name">${over < 0 ? MISSING : SPILLED}</span><b>${usd(Math.abs(over))}</b></li>`,
  ].join("");
}
export const first = (m: Money) => `<span>${say(holds(m))}</span> <span>${say(short(m))}</span>`;

// ---------- who pays ----------
export const PAYERS = [{ id: "factory", name: "Factory", dye: 2 }, { id: "shoppers", name: "Shoppers", dye: -1 }, { id: "brand", name: "Brand", dye: 5 }, { id: "store", name: "Store", dye: 6 }] as const;
/** Where the tube is cut, from 0 to 1: after the factory, after the shoppers, and in the middle of what is left. */
export const cuts = ({ factory, shopper }: Choice): [number, number, number] => { const a = factory / 100, b = a + ((1 - a) * shopper) / 100; return [a, b, (1 + b) / 2]; };
const pc = (part: number) => `${+(part * 100).toFixed(2)}%`;
export const parts = (m: Money) => {
  const [a, b, c] = cuts(m.choice), wide = m.rise === 0 ? [0, 0, 0, 0] : [a, b - a, c - b, 1 - c];
  return PAYERS.map((p, i) => `<i class="lie ${p.id}" style="width:${pc(wide[i]!)}"></i>`).join("");
};
/** Where the names stand over the tube: each over the middle of its part, and pushed aside where two would touch. wide: how wide a name is, as a part of the tube. */
const seats = (m: Money, wide: number) => {
  const [a, b, c] = cuts(m.choice), middle = [a / 2, (a + b) / 2, (b + c) / 2, (c + 1) / 2], at = [...middle];
  for (let i = 1; i < 4; i++) at[i] = Math.max(at[i]!, at[i - 1]! + wide);
  for (let i = 3; i >= 0; i--) at[i] = Math.min(at[i]!, i === 3 ? 1 - wide : at[i + 1]! - wide);
  return { middle, at };
};
export const payers = (m: Money, wide = 0.25) => PAYERS.map((p, i) => `<li class="${p.id}" style="left:${pc(seats(m, wide).at[i]!)}"><span>${p.name}</span> <b>${usd(Math.abs(m.pays[p.id]))}</b></li>`).join("");
/** Lines from the names to their part of the tube, in percent of the width and height between them. */
export const reach = (m: Money, wide = 0.25) => {
  const { middle, at } = seats(m, wide);
  return PAYERS.map((p, i) => `<path class="${p.id}" d="M${+(at[i]! * 100).toFixed(2)} 0V71L${+(middle[i]! * 100).toFixed(2)} 89V100"/>`).join("");
};
/** What studies found shoppers pay, etched into the tube like the marks of a measuring glass. */
export const etched = ({ choice }: Money) => {
  const [a] = cuts(choice);
  return found.shopper_share.flatMap((s) => ("same_percent" in s && s.same_percent ? [s.share, s.same_percent] : [s.share])).map((s) => `<i style="left:${pc(a + (1 - a) * s)}"></i>`).join("");
};
export const who = (m: Money) => say(whoPays(m)) + (m.choice.day === "proposed" ? ` ${otherProposal(m.choice)}` : "");
export const loss = (m: Money) => losses(m) ?? "";
/** The data file names the text that was read. A person is better off with the page about the paper. */
const PAGE: Record<string, string> = { "https://www.imf.org/-/media/files/publications/wp/2026/english/wpiea2026149-source-pdf.pdf.md": "https://www.imf.org/en/publications/wp/issues/2026/07/17/tariff-pass-through-and-import-reallocation-577819" };
export const studies = (of: "factory" | "shopper") => {
  const list: { share: number; same_percent?: number; who: string; published: number; about: string; url: string }[] = of === "factory" ? found.factory_share : found.shopper_share;
  const set = (share: number) => `<button type="button" data-set="${of}" value="${Math.round(share * 100)}" aria-label="Set to ${Math.round(share * 100)}%">${Math.round(share * 100)}%</button>`;
  return list.map((s) => `<li><span class="set">${set(s.share)}${s.same_percent ? set(s.same_percent) : ""}</span><span><a href="${safe(PAGE[s.url] ?? s.url)}">${safe(s.who)}, ${s.published}</a>. ${safe(s.about)}.</span></li>`).join("");
};

// ---------- the straight glass ----------
/** The top mark on the glass, in dollars: there is always room for a little more tariff. */
export const top = (m: Money) => Math.ceil(Math.max(m.choice.price * 1.12, (m.list / 100) * 1.03) / 20) * 20;
const split = (m: Money) => m.layers.map((l) => { const { rows, note } = inside(l.id, m); return { ...l, note, rows: rows.map((r) => r[0]), cut: rows.length ? shareCents(rows.map((r) => r[1]), l.cents / 100).parts : [] }; });

export function glass(m: Money): string {
  const high = top(m), marks = Array.from({ length: high / 20 + 1 }, (_, i) => i * 20);
  const layers = split(m).map((l) => {
    let at = 0; // where one part of a layer ends and the next begins. The first on the list is on top
    const lines = l.cents > 0 && l.cut.every((c) => c >= 0) ? l.cut.slice(0, -1).map((c) => { at += c; return `<u style="top:${pc(at / l.cents)}"></u>`; }).join("") : "";
    return `<i class="stand ${l.id}" style="height:${pc(Math.max(0, l.cents) / 100 / high)}">${lines}</i>`;
  });
  return `<ol class="marks">${marks.map((d) => `<li style="bottom:${pc(d / high)}">$${d}</li>`).join("")}</ol><div class="tall"><div class="liquid">${layers.reverse().join("")}</div></div><i class="base"></i>`;
}
/** What is in each layer stands on both sides of the glass. They are dealt out so that the lines to them stay short. */
export const SIDES = { right: ["discount", "store", "tariff", "shipping", "workers"], left: ["brand", "factory", "materials"] } as const;
export type Side = keyof typeof SIDES;
/** likely: the ranges, which take longer to work out. */
export const blocks = (m: Money, likely: string[], side: Side) => {
  const layers = split(m);
  return SIDES[side]
    .map((id) => layers.findIndex((l) => l.id === id))
    .map((i) => { const l = layers[i]!; return `<li class="block ${l.id}" style="--turn:${layers.length - i}"><h3><span>${l.name}</span> <b>${usd(l.cents)}</b></h3>${l.rows.length ? `<dl>${l.rows.map((name, k) => `<div><dt>${safe(name)}</dt><dd>${usd(l.cut[k]!)}</dd></div>`).join("")}</dl>` : ""}${l.note ? `<p>${safe(l.note)}</p>` : ""}<p class="likely">${likely[i]}</p></li>`; })
    .join("");
};
export const likely = (m: Money): string[] =>
  BOXES.map((box) => {
    const { low, high } = rangeOf(m.settings, (pair) => box.slices.reduce((sum, slice) => sum + pair[slice], 0));
    return `Likely ${usd(Math.round(low * 100))} to ${usd(Math.round(high * 100))}`;
  });

// ---------- how it works ----------
/** The stops of one pair on its way, and how many layers it has by then. */
export const STOPS = { factory_price: 3, landed: 5, wholesale: 6, paid: 7, list: 8 } as const;
export type Stop = keyof typeof STOPS;
export const sum = (m: Money, stop: Stop) => usd(stop === "list" ? m.list : Math.round(m.answer.after[stop] * 100));
export const cup = (m: Money, stop: Stop) =>
  `<div class="tall"><div class="liquid">${m.layers.slice(0, STOPS[stop]).map((l) => `<i class="stand ${l.id}" style="height:${pc(Math.max(0, l.cents) / 100 / top(m))}"></i>`).reverse().join("")}</div></div><i class="base"></i>`;

/** The liquids of the straight glasses and the colors of the lines. They never change, so they are part of the style. */
export const liquids = () => {
  // Saffron gets darker with depth faster than the others, so there is less of it. The milk is a little gray, or it would look like a gap.
  const pour = (i: number, along: "x" | "y") => { const id = BOXES[i]!.id, dye = DYES[i]!; return across(id === "shipping" ? { ...dye, glow: toLight("#c9d2d7") } : dye, along, id === "workers" ? 17 : 60); };
  return `:root{${BOXES.map((b, i) => `--line-${b.id}:${LINES[i]};--stand-${b.id}:${pour(i, "y")};`).join("")}${PAYERS.map((p) => `--lie-${p.id}:${p.dye < 0 ? across(INK, "x") : pour(p.dye, "x")};`).join("")}--line-shoppers:#1f292f;--stand-air:${across("air", "y")};--stand-foot:${across("glass", "y")};--lie-air:${across("air", "x")}}`;
};
