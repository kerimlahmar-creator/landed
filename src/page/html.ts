// Everything on the page that holds a number, as HTML. The build writes these into index.html with the values at the start,
// so the page reads without JavaScript. When a choice changes, the page calls the same functions again and patches what differs.
import { DYES, INK, LINES, toLight } from "../glass/dyes.ts";
import { across } from "../glass/tube.ts";
import { shareCents } from "../model/cents.ts";
import { rangeOf } from "../model/model.ts";
import { studies as found } from "../model/numbers.ts";
import { BOXES, usd } from "./boxes.ts";
import { inside } from "./details.ts";
import { money, type Money } from "./money.ts";
import { BANDS, changes, COUNTRIES, DAYS, LIMITS, samePair, UPPERS, USES, type Choice } from "./state.ts";
import { holds, losses, otherProposal, percentMarkups, short, whoPays, type Piece } from "./words.ts";

const safe = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;").replace(/'/g, "’");
const say = (pieces: Piece[]) => pieces.map((p) => (typeof p === "string" ? safe(p) : `<b>${p.b}</b>`)).join("");
export const round = (cents: number) => usd(cents).replace(".00", "");

// ---------- choices ----------
export const MENUS = { upper: "Made of", use: "Made for", band: "Rubber edge", country: "Made in", day: "US tariff" } as const;
/** Two numbers to type in, with what stands before and after them. */
export const FIELDS = { price: ["$", "", "List price in 2024, in dollars"], own: ["+", "%", "Your own tariff, in percent on top of the base rate"] } as const;
export type MenuId = keyof typeof MENUS;
export type FieldId = keyof typeof FIELDS;
export const options = (id: MenuId): { id: string; name: string }[] => {
  const list: { id: unknown; name: string }[] = { upper: UPPERS, use: USES, band: BANDS, country: COUNTRIES, day: DAYS }[id];
  return list.map((x) => ({ id: String(x.id), name: x.name }));
};
/** A choice. Without JavaScript it is just the word. */
const menu = (id: MenuId, { choice }: Money) => `<span class="pick" data-pick="${id}">${options(id).find((o) => o.id === String(choice[id]))!.name}</span>`;
const field = (id: FieldId, { choice }: Money) => `<span class="field" data-pick="${id}"${id === "own" && choice.day !== "own" ? " hidden" : ""}>${FIELDS[id][0]}${choice[id]}${FIELDS[id][1]}</span>`;
/** The tariff, with room to type your own. The knob beside the shoe is for that, so there the number isn't needed. */
export const tariff = (m: Money) => `${menu("day", m)} ${field("own", m)}`;
const KNIT = "Knit pair from Vietnam, 2024"; // whose price it is, as soon as this pair is another one

export const choices = (m: Money) =>
  `<div><dt>${samePair(m.choice) ? "List price in 2024" : KNIT}</dt><dd>${field("price", m)}</dd></div>`
  + (["country", "upper", "use", "band", "day"] as const)
    // the law asks about use only for textile, and about rubber only for plastic
    .map((id) => `<div${(id === "use" && m.choice.upper !== "textile") || (id === "band" && m.choice.upper !== "plastic") ? " hidden" : ""}><dt>${MENUS[id]}</dt><dd>${id === "day" ? tariff(m) : menu(id, m)}</dd></div>`)
    .join("")
  + (m.choice.upper === "leather" ? '<div class="off"><dt>Made for</dt><dd>any use</dd></div>' : ""); // so that the list keeps its places

// ---------- the shoe ----------
/** What the rate is taken on. With the port fees it makes the amount in the row. */
export const rate = (m: Money) => `<b>${m.percent}%</b> of the ${usd(Math.round(m.answer.after.factory_price * 100))} the factory is paid, plus ${usd(m.fees)} port fees`;
/** Where a tariff stands on the rail of the red knob, from 0 to 1, and back. The scale is a square root, because the real tariffs are all near its low end. */
export const along = (points: number) => Math.sqrt(points / LIMITS.own[1]);
export const points = (at: number) => at * at * LIMITS.own[1];
/** What stands on that rail: the rates at both ends, and the tariffs of the menu. */
export const rail = (m: Money) => {
  const end = (own: number) => `${money({ ...m.choice, day: "own", own }).percent}%`;
  return { low: end(LIMITS.own[0]), high: end(LIMITS.own[1]), marks: DAYS.filter((d) => d.id !== "own").map((d) => ({ name: d.name, at: along(money({ ...m.choice, day: d.id }).extra) })) };
};
/** Whose price the visitor sets: that of the knit sports pair from Vietnam, in 2024. */
export const was = (m: Money) => `${samePair(m.choice) ? "It was" : "Knit from Vietnam was"} ${field("price", m)} in 2024`;
/** What lies on the table. It is part of the list price, and not one more cost. */
export const over = (m: Money) => { const more = m.list - m.choice.price * 100; return more === 0 ? "" : more > 0 ? `<b>${usd(more)}</b> of the list price runs over the top` : `The shoe is <b>${usd(-more)}</b> short of full`; };
/** The rows beside the shoe, the first to be paid first. What the buyer pays is the sum of the seven who get something. */
export function list(m: Money): string {
  const more: Partial<Record<string, string>> = { materials: ` ${menu("upper", m)}<small>Changes only the tariff</small>`, factory: ` in ${menu("country", m)}`, tariff: ` ${menu("day", m)}` };
  const row = (name: string, text: string, cents: number, i?: number) => `<li class="row ${name}"${i === undefined ? "" : ` style="--i:${i}"`}><span class="name">${text}</span><b>${usd(cents)}</b></li>`;
  const { low, high, marks } = rail(m);
  const knob = `<li id="knob"><div class="rail"><span>${low}</span><div class="way"><input id="slide" type="range" min="${LIMITS.own[0]}" max="${LIMITS.own[1]}" step="1" aria-label="${FIELDS.own[2]}">${marks.map((k) => `<u style="left:${+(k.at * 100).toFixed(1)}%"></u>`).join("")}<i></i></div><span>${high}</span></div><p id="share">${rate(m)}</p><p id="tag">List price <b>${usd(m.list)}</b></p></li>`;
  return m.layers.map((l, i) => row(l.id, l.name + (more[l.id] ?? ""), l.cents, i) + (l.id === "tariff" ? knob : "") + (l.id === "store" ? row("pay", "You pay", m.paid) : "")).join("")
    + row("total", "List price", m.list) + `<li class="was">${was(m)}</li><li class="over">${over(m)}</li>`;
}
/** That something isn't as the page opened, and the way back. notes: what the page couldn't show, which matters more. */
export const changed = (m: Money, notes: string[] = []) => {
  const list = changes(m.choice), words = notes.length ? notes.join(" ") : list.length ? `You changed ${list.length === 1 ? list[0] : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`}.` : "";
  return words && `${safe(words)} <button type="button" data-reset>Start over</button>`;
};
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
/** What studies found shoppers pay, etched into the tube like the marks of a measuring glass. The second mark of a study is its other reading. */
export const etched = ({ choice }: Money) => {
  const [a] = cuts(choice);
  return found.shopper_share.flatMap((s) => ("same_percent" in s && s.same_percent ? [s.share, s.same_percent] : [s.share])).map((s) => `<i style="left:${pc(a + (1 - a) * s)}"></i>`).join("");
};
/** The rise in large letters, beside the menu that sets it. */
export const rise = (m: Money) => (m.choice.day === "2024" ? "No rise yet: this is the tariff of 2024" : m.rise === 0 ? "The same as in 2024" : `<b>${m.choice.day === "proposed" && m.rise > 0 ? "Up to " : ""}${usd(Math.abs(m.rise))}</b> ${m.rise > 0 ? "more" : "less"} than in 2024`);
export const who = (m: Money) => say(whoPays(m)) + (m.choice.day === "proposed" ? ` ${say(otherProposal(m.choice))} <a href="${PROPOSED}">The announcement</a>` : "");
export const loss = (m: Money) => losses(m) ?? "";
export const more = (m: Money) => say(percentMarkups(m));
const PROPOSED = "https://ustr.gov/about/policy-offices/press-office/press-releases/2026/november/ustr-makes-determinations-and-proposes-actions-14-section-301-investigations-relating-structural";
/** The data file names the text that was read. A person is better off with the page about the paper. */
const PAGE: Record<string, string> = { "https://www.imf.org/-/media/files/publications/wp/2026/english/wpiea2026149-source-pdf.pdf.md": "https://www.imf.org/en/publications/wp/issues/2026/07/17/tariff-pass-through-and-import-reallocation-577819" };
/** What each study found, in plain words, with what it would mean for this pair in dollars. The names come last. */
export const studies = (of: "factory" | "shopper", m: Money) => {
  const list: { share: number; same_percent?: number; who: string; published: number; about: string; url: string }[] = of === "factory" ? found.factory_share : found.shopper_share;
  const set = (share: number) => {
    const v = Math.round(share * 100), cents = Math.abs(money({ ...m.choice, [of]: v }).pays[of === "factory" ? "factory" : "shoppers"]);
    return `<button type="button" data-set="${of}" value="${v}" aria-pressed="${v === m.choice[of]}" aria-label="${of === "factory" ? "Let the factory pay" : "Let shoppers pay"} ${v}%${of === "factory" ? "" : " of the rest"}, ${usd(cents)}"><b>${v}%</b> ${usd(cents)}</button>`;
  };
  return list.map((s) => `<li><span class="set">${set(s.share)}${s.same_percent ? set(s.same_percent) : ""}</span><span>${safe(s.about)}. <a href="${safe(PAGE[s.url] ?? s.url)}">${safe(s.who)}, ${s.published}${/cbo\.gov/.test(s.url) ? ", PDF page 38" : ""}</a></span></li>`).join("");
};

// ---------- the straight glass ----------
/** The top mark on the glass, in dollars: there is always room for a little more tariff. */
export const top = (m: Money) => Math.ceil(Math.max(m.choice.price * 1.12, (m.list / 100) * 1.03) / 20) * 20;
const split = (m: Money) => m.layers.map((l) => { const { rows, note } = inside(l.id, m); return { ...l, note, rows: rows.map((r) => r[0]), cut: rows.length ? shareCents(rows.map((r) => r[1]), l.cents / 100).parts : [] }; });

export function glass(m: Money): string {
  const high = top(m), full = m.list / 100, marks = Array.from({ length: high / 20 + 1 }, (_, i) => i * 20);
  const layers = split(m).map((l) => {
    let at = 0; // where one part of a layer ends and the next begins. The first on the list is on top
    const lines = l.cents > 0 && l.cut.every((c) => c >= 0) ? l.cut.slice(0, -1).map((c) => { at += c; return `<u style="top:${pc(at / l.cents)}"></u>`; }).join("") : "";
    return `<i class="stand ${l.id}" style="height:${pc(Math.max(0, l.cents) / 100 / high)}">${lines}</i>`;
  });
  // the list price is a mark on the scale too, and hides a round one that stands too close
  return `<ol class="marks">${marks.map((d) => `<li${Math.abs(d - full) < high * 0.065 ? ' class="off"' : ""} style="bottom:${pc(d / high)}">$${d}</li>`).join("")}<li class="full" style="bottom:${pc(full / high)}"><b>${usd(m.list)}</b><small>list price</small></li></ol><div class="tall"><div class="liquid">${layers.reverse().join("")}</div></div><i class="base"></i>`;
}
/** The layers from the top to the sole, each a row that opens to what is in it. likely: the ranges, which take longer to work out. */
export const blocks = (m: Money, likely: string[]) =>
  split(m).map((l, i) => {
    const rows = l.rows.map((name, k) => `<div><dt>${safe(name)}</dt><dd>${usd(l.cut[k]!)}</dd></div>`).join("");
    const tested = l.id === "tariff" ? '<p>The real amount is probably a little lower. <a href="#lean">What the tests say</a></p>' : "";
    return `<details class="block ${l.id}" name="layer"${l.id === "store" ? " open" : ""}><summary><i></i><span class="name">${l.name}</span> <b>${usd(l.cents)}</b> <small class="likely">${likely[i]}</small></summary><div class="inside">${rows ? `<dl>${rows}</dl>` : ""}${l.note ? `<p>${safe(l.note)}</p>` : ""}${tested}</div></details>`;
  }).reverse().join("");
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
