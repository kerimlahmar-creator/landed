// The same money in a straight glass, where height is money, with what is in each layer beside it. Then the glasses of "How it works".
import { BOXES } from "./boxes.ts";
import { blocks, choices, cup, glass, likely, sum, type Side, type Stop } from "./html.ts";
import { lazily } from "./lazily.ts";
import { money } from "./money.ts";
import { patch } from "./patch.ts";
import type { Store } from "./state.ts";

const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector<T>(q)!;

export function startStraight(store: Store): void {
  const room = $("#open"), sides = [...room.querySelectorAll<HTMLElement>("[data-side]")], threads = $<SVGSVGElement>("#threads"), upright = matchMedia("(max-width: 1000px), (max-aspect-ratio: 1/1)");
  let ranges = likely(money(store.now)), later: ReturnType<typeof setTimeout>;

  /** A line from the middle of each layer to what is in it. */
  const route = () => {
    const from = room.getBoundingClientRect(), wall = $("#glass .tall").getBoundingClientRect(), narrow = upright.matches;
    threads.setAttribute("viewBox", `0 0 ${from.width} ${from.height}`);
    threads.innerHTML = BOXES.map(({ id }, i) => {
      const a = $(`#glass .${id}`).getBoundingClientRect(), b = $(`#open .block.${id} h3`).getBoundingClientRect(), left = b.right < wall.left;
      const x = (left ? wall.left + 5 : wall.right - 5) - from.left, end = (left ? b.right + 9 : b.left - (narrow ? 5 : 9)) - from.left, y = (a.top + a.bottom) / 2 - from.top, gap = end - x;
      const row = (narrow ? b.top + parseFloat(getComputedStyle(room).fontSize) * 0.85 : (b.top + b.bottom) / 2) - from.top;
      if (!narrow) return `<path class="${id}" d="M${x.toFixed(1)} ${y.toFixed(1)}h${(gap * (left ? 0.42 : 0.2)).toFixed(1)}L${(end - gap * 0.2).toFixed(1)} ${row.toFixed(1)}H${end.toFixed(1)}"/>`;
      // on a phone they go up side by side, the lowest layer farthest from the glass, so that no two cross
      const lane = x + 5 + (gap - 14) * ((8 - i) / 8), up = Math.sign(row - y), r = Math.min(6, Math.abs(row - y) / 2);
      return `<path class="${id}" d="M${x.toFixed(1)} ${y.toFixed(1)}H${(lane - r).toFixed(1)}Q${lane.toFixed(1)} ${y.toFixed(1)} ${lane.toFixed(1)} ${(y + up * r).toFixed(1)}V${(row - up * r).toFixed(1)}Q${lane.toFixed(1)} ${row.toFixed(1)} ${(lane + r).toFixed(1)} ${row.toFixed(1)}H${end.toFixed(1)}"/>`;
    }).join("");
  };
  const show = () => {
    const m = money(store.now);
    patch($("#glass"), glass(m)); patch($("#choices"), choices(m));
    for (const e of sides) patch(e, blocks(m, ranges, e.dataset.side as Side));
    route();
  };
  const cups = () => {
    const m = money(store.now);
    for (const e of document.querySelectorAll<HTMLElement>("[data-sum]")) e.textContent = sum(m, e.dataset.sum as Stop);
    for (const e of document.querySelectorAll<HTMLElement>("[data-cup]")) patch(e, cup(m, e.dataset.cup as Stop));
  };
  const soon = lazily($("#straight"), show);
  store.listen(() => {
    soon();
    // the likely ranges take 2,000 runs of the model, so they wait until the hand rests
    room.classList.add("moving"); clearTimeout(later);
    later = setTimeout(() => { ranges = likely(money(store.now)); room.classList.remove("moving"); show(); }, 300);
  });
  store.listen(lazily($(".way"), cups));
  show(); cups();
  const sizes = new ResizeObserver(route);
  for (const e of [room, ...room.querySelectorAll(".block")]) sizes.observe(e);
  $("#glass").addEventListener("transitionend", route);
}
