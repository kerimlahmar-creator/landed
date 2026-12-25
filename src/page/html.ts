// Everything on the page that holds a number, as HTML. The build writes these into index.html with the values at the start,
// so the page reads without JavaScript. When a choice changes, the page calls the same functions again and patches what differs.
import { DYES, INK, LINES, toLight } from "../glass/dyes.ts";
import { across } from "../glass/tube.ts";
import { shareCents } from "../model/cents.ts";
import { rangeOf } from "../model/model.ts";
import { studies } from "../model/numbers.ts";
import { BOXES, usd } from "./boxes.ts";
import { feeName, inside } from "./details.ts";
import { money, type Money } from "./money.ts";
import { BANDS, changes, COUNTRIES, DAYS, LIMITS, UPPERS, USES, type Choice } from "./state.ts";
import { holds, losses, otherProposal, percentMarkups, short, whoPays, type Piece } from "./words.ts";

const safe = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;").replace(/'/g, "’");
const say = (pieces: Piece[]) => pieces.map((p) => (typeof p === "string" ? safe(p) : `<b>${p.b}</b>`)).join("");
export const round = (cents: number) => usd(cents).replace(".00", "");

// ---------- choices ----------
export const MENUS = { upper: "Made of", use: "Customs calls it", band: "Customs calls it", country: "Made in", day: "US tariff" } as const;
/** Two numbers to type in, with what stands before and after them. */
export const FIELDS = { price: ["$", "", "List price in 2024, in dollars"], own: ["", "%", "Your own tariff, in percent"] } as const;
export type MenuId = keyof typeof MENUS;
export type FieldId = keyof typeof FIELDS;
export const options = (id: MenuId): { id: string; name: string }[] => {
  const list: { id: unknown; name: string }[] = { upper: UPPERS, use: USES, band: BANDS, country: COUNTRIES, day: DAYS }[id];
  return list.map((x) => ({ id: String(x.id), name: x.name }));
};
/** A choice. Without JavaScript it is just the word. */
const menu = (id: MenuId, { choice }: Money) => `<span class="pick" data-pick="${id}">${options(id).find((o) => o.id === String(choice[id]))!.name}</span>`;
/** What such a field shows. A tariff is always the whole rate, as beside the red knob. */
export const typed = (id: FieldId, m: Money) => (id === "own" ? m.percent : m.choice.price);
const field = (id: FieldId, m: Money) => `<span class="field" data-pick="${id}"${id === "own" && m.choice.day !== "own" ? " hidden" : ""}>${FIELDS[id][0]}${typed(id, m)}${FIELDS[id][1]}</span>`;
/** The tariff, with room to type your own. The knob beside the shoe is for that, so there the number isn't needed. */
export const tariff = (m: Money) => `${menu("day", m)} ${field("own", m)}`;

export const choices = (m: Money) =>
  `<div><dt>List price in 2024</dt><dd>${field("price", m)}</dd></div>`
  + (["country", "upper", "use", "band", "day"] as const)
    // customs tells two kinds of knit shoes apart, and two kinds of plastic ones
    .map((id) => `<div${(id === "use" && m.choice.upper !== "textile") || (id === "band" && m.choice.upper !== "plastic") ? " hidden" : ""}><dt>${MENUS[id]}</dt><dd>${id === "day" ? tariff(m) : menu(id, m)}</dd></div>`)
    .join("")
  + (m.choice.upper === "leather" ? '<div class="fixed"><dt>Customs calls it</dt><dd>a men’s shoe</dd></div>' : ""); // so that the list keeps its places

// ---------- the shoe ----------
/** What the rate is taken on. With the port fees it makes the amount in the row. */
export const rate = (m: Money) => `<b>${m.percent}%</b> of the ${usd(Math.round(m.answer.after.factory_price * 100))} for materials, workers and factory, plus ${usd(m.fees)} ${feeName(m.choice.country)}`;
/** Where a tariff stands on the rail of the red knob, from 0 to 1, and back. The scale is a square root, because the real tariffs are all near its low end. */
export const along = (points: number) => Math.sqrt(points / LIMITS.own[1]);
export const points = (at: number) => at * at * LIMITS.own[1];
/** What stands on that rail: the rates at both ends, and the tariffs of the menu. */
export const rail = (m: Money) => {
  const end = (own: number) => `${money({ ...m.choice, day: "own", own }).percent}%`;
  return { low: end(LIMITS.own[0]), high: end(LIMITS.own[1]), marks: DAYS.filter((d) => d.id !== "own").map((d) => { const { extra, percent } = money({ ...m.choice, day: d.id }); return { name: d.name, extra, percent, at: along(extra) }; }) };
};
/** The rate at the red knob, and whose it is: a tariff of the menu, or the visitor's own. */
export const pulled = (m: Money) => { const here = rail(m).marks.find((k) => k.name === DAYS.find((d) => d.id === m.choice.day)!.name || Math.abs(k.extra - m.extra) < 0.05); return `${m.percent}% <small>${here?.name ?? "Your own"}</small>`; };
/** The price that the visitor sets: what this pair listed for in 2024. */
export const was = (m: Money) => `It was ${field("price", m)} in 2024`;
/** The same under the slider of a phone, where the list price is far away. */
export const tag = (m: Money) => `List price <b>${usd(m.list)}</b>, and ${round(m.choice.price * 100)} in 2024`;
/** What the material does. Customs goes by it, and the model leaves the cost of the materials as it is. */
export const builds = (m: Money) => {
  if (m.choice.upper === "textile") return "Changes only the tariff";
  const knit = money({ ...m.choice, upper: "textile" }).base;
  return m.base === knit ? "The same tariff as knit" : `Its base tariff is ${m.base}%, and knit’s ${knit}%`;
};
/** What lies on the table. It is part of the list price, and not one more cost. */
export const over = (m: Money) => { const more = m.list - m.choice.price * 100; return more === 0 ? "" : more > 0 ? `<b>${usd(more)}</b> of the list price runs over the top` : `The shoe is <b>${usd(-more)}</b> short of full`; };
/** The rows beside the shoe, the first to be paid first. What the buyer pays is the sum of the seven who get something. */
export function list(m: Money): string {
  const more: Partial<Record<string, string>> = { materials: ` ${menu("upper", m)}<small>${builds(m)}</small>`, factory: ` in ${menu("country", m)}`, tariff: ` ${menu("day", m)}` };
  const row = (name: string, text: string, cents: number, i?: number) => `<li class="row ${name}"${i === undefined ? "" : ` style="--i:${i}"`}><span class="name">${text}</span><b>${usd(cents)}</b></li>`;
  const { low, high } = rail(m);
  const knob = `<li id="knob"><div class="rail"><span>${low}</span><div class="way"><input id="slide" type="range" min="${LIMITS.own[0]}" max="${LIMITS.own[1]}" step="1" aria-label="${FIELDS.own[2]}"><i></i></div><span>${high}</span></div><p id="share">${rate(m)}</p><p id="tag">${tag(m)}</p></li>`;
  return '<li class="about">Estimates for an average pair</li>' + m.layers.map((l, i) => row(l.id, `<a href="#in-${l.id}">${l.name}</a>${more[l.id] ?? ""}`, l.cents, i) + (l.id === "tariff" ? knob : "") + (l.id === "store" ? row("pay", "You pay, on average", m.paid) : "")).join("")
    + row("total", "List price", m.list) + `<li class="was">${was(m)}</li><li class="over">${over(m)}</li>`;
}
/** That something isn't as the page opens, and the way back. notes: what the page couldn't show, which matters more. by: who changed it, the link that opened the page, the visitor, or both. */
export const changed = (m: Money, notes: string[] = [], by: "you" | "link" | "both" = "you") => {
  const list = changes(m.choice), what = list.length === 1 ? list[0] : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
  const words = notes.length ? notes.join(" ") : !list.length ? "" : by === "you" ? `You changed ${what}.` : by === "link" ? `This link comes with changes: ${what}.` : `Changed: ${what}.`;
  return words && `${safe(words)} <button type="button" data-reset>Start over</button>`;
};
export const first = (m: Money) => `<span>${say(holds(m))}</span> <span>${say(short(m))}${m.rise ? ' <a href="#who">Change the split</a>' : ""}</span>`;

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
/** The question over the tube, and what the two knobs say. A tariff can also fall, and then there is something to save. */
export const asks = (m: Money) => (m.rise < 0 ? "Who saves when it falls?" : "Who pays for the rise?");
export const knob = (of: Of, m: Money) => { const pay = m.rise < 0 ? "save" : "pay"; return of === "factory" ? `The factory <small>${pay}s <b>${m.choice.factory}%</b></small>` : `Shoppers ${pay} <b>${m.choice.shopper}%</b> <small>of the rest</small>`; };
/** The rise in large letters, beside the menu that sets it. */
export const rise = (m: Money) => (m.choice.day === "2024" ? "No rise yet: this is the tariff of 2024" : m.rise === 0 ? "The same as in 2024" : `<b>${m.choice.day === "proposed" && m.rise > 0 ? "Up to " : ""}${usd(Math.abs(m.rise))}</b> ${m.rise > 0 ? "more" : "less"} than in 2024`);
export const who = (m: Money) => {
  const { day, country } = m.choice, link = (to: string, name: string) => ` <a href="${to}">${name}</a>`;
  return say(whoPays(m)) + (day === "proposed" ? ` ${say(otherProposal(m.choice))}${link(PROPOSED, "The announcement")},${link(notice(country), `the notice for ${COUNTRIES.find((c) => c.id === country)!.name}`)}` : day === "today" ? link(CASE, "The case") : day === "2025-10" && m.rise > 0 ? link(SUIT, "The one against Nike") : "");
};
export const loss = (m: Money) => losses(m) ?? "";
export const more = (m: Money) => say(percentMarkups(m));
const PROPOSED = "https://ustr.gov/about/policy-offices/press-office/press-releases/2026/november/ustr-makes-determinations-and-proposes-actions-14-section-301-investigations-relating-structural";
/** The notices of the proposed rates, one for each country, all of December 3, 2026. */
const NOTICES: Record<Choice["country"], string> = { VNM: "2026-24545", CHN: "2026-24549", IDN: "2026-24544", KHM: "2026-24559", IND: "2026-24550" };
const notice = (country: Choice["country"]) => `https://www.federalregister.gov/documents/2026/12/03/${NOTICES[country]}/notice-of-determination-and-request-for-comments-concerning-proposed-action-in-the-section-301`;
/** The case about the forced labor duty (US Court of International Trade, 26-cv-03555), and shoppers who want back what a brand gets back. */
const CASE = "https://www.troutman.com/insights/getting-duties-back-where-recovery-stands-under-ieepa-section-122-and-section-301-forced-labor-tariffs/", SUIT = "https://www.thefashionlaw.com/nike-faces-class-action-over-alleged-double-recovery-of-tariff-costs/";
/** The data file names the text that was read. A person is better off with the page about the paper. */
const PAGE: Record<string, string> = { "https://www.imf.org/-/media/files/publications/wp/2026/english/wpiea2026149-source-pdf.pdf.md": "https://www.imf.org/en/publications/wp/issues/2026/07/17/tariff-pass-through-and-import-reallocation-577819" };
type Of = "factory" | "shopper";
interface Study { share: number; same_percent?: number; who: string; published: number; about: string; url: string }
/** What studies found, the smallest first, and who found it. Some have two results: the second assumes that shoes go up by the same percent as the goods in the study. */
const found = (of: Of) => {
  const by = new Map<number, { study: Study; again: boolean }[]>();
  for (const study of (of === "factory" ? studies.factory_share : studies.shopper_share) as Study[])
    for (const [again, share] of [[false, study.share], [true, study.same_percent]] as const) if (share !== undefined) { const v = Math.round(share * 100); by.set(v, [...(by.get(v) ?? []), { study, again }]); }
  return [...by].sort(([a], [b]) => a - b);
};
/** A button for each result. */
export const chips = (of: Of, m: Money) => found(of).map(([v]) =>
  `<button type="button" data-set="${of}" value="${v}" aria-pressed="${v === m.choice[of]}" aria-label="${of === "factory" ? `The factory: ${v}%` : `Shoppers: ${v}% of the rest`}">${v}%</button>`).join("");
/** Right under the buttons: what the number that is set means for this pair, and who found it. */
export const source = (of: Of, m: Money) => {
  const v = m.choice[of], cents = Math.abs(m.pays[of === "factory" ? "factory" : "shoppers"]), hits = found(of).find(([w]) => w === v)?.[1];
  const means = `<b>${v}%${of === "factory" ? "" : " of the rest"}${m.rise ? ` is ${usd(cents)}` : ""}.</b> `;
  if (!hits) return `${means}No study found just that.`;
  return means + hits.map(({ study: s, again }) =>
    `${again ? `As at ${Math.round(s.share * 100)}%, but with shoes going up by the same percent as the goods in that study` : safe(s.about)}. <a href="${safe(PAGE[s.url] ?? s.url)}">${safe(s.who)}, ${s.published}${/cbo\.gov/.test(s.url) ? ", PDF page 38" : ""}</a>`).join(". ");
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
    const from = m.choice.day === "proposed" ? `<p>The US Trade Representative proposed the new rate on November 25, 2026, and it isn’t in force. <a href="${PROPOSED}">The announcement</a></p>` : "";
    const tested = l.id === "tariff" ? `${from}<p>The real amount is probably a little lower. <a href="#lean">What the tests say</a></p>` : "";
    return `<details class="block ${l.id}" id="in-${l.id}" name="layer"${l.id === "store" ? " open" : ""}><summary><i></i><span class="name">${l.name}</span> <b>${usd(l.cents)}</b> <small class="likely">${likely[i]}</small></summary><div class="inside">${rows ? `<dl>${rows}</dl>` : ""}${l.note ? `<p>${safe(l.note)}</p>` : ""}${tested}</div></details>`;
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
  return `:root{${BOXES.map((b, i) => `--line-${b.id}:${LINES[i]};--stand-${b.id}:${pour(i, "y")};`).join("")}${PAYERS.map((p) => `--lie-${p.id}:${p.dye < 0 ? across(INK, "x") : pour(p.dye, "x")};`).join("")}--line-shoppers:#1f292f;--stand-ink:${across(INK, "y")};--stand-air:${across("air", "y")};--stand-foot:${across("glass", "y")};--lie-air:${across("air", "x")}}`;
};
