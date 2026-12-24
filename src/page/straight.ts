// The same money in a straight glass, where height is money. Beside it the layers are a list, and each opens to what is in it. Then the glasses of "How it works".
import { BOXES } from "./boxes.ts";
import { blocks, choices, cup, glass, likely, sum, type Stop } from "./html.ts";
import { lazily } from "./lazily.ts";
import { money } from "./money.ts";
import { patch } from "./patch.ts";
import { NARROW, type Store } from "./state.ts";

const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector<T>(q)!;

export function startStraight(store: Store): void {
  const stage = $(".stage"), list = $("#open"), threads = $<SVGSVGElement>("#threads"), narrow = matchMedia(NARROW);
  let ranges = likely(money(store.now)), later: ReturnType<typeof setTimeout>;

  /** A line from the middle of each layer to its row. In a narrow window the color in the row is enough. */
  const route = () => {
    if (narrow.matches) { threads.replaceChildren(); return; }
    const from = stage.getBoundingClientRect(), x = $("#glass .tall").getBoundingClientRect().right - from.left - 5;
    threads.setAttribute("viewBox", `0 0 ${from.width} ${from.height}`);
    threads.innerHTML = BOXES.map(({ id }) => {
      const a = $(`#glass .${id}`).getBoundingClientRect(), b = $(`#open .${id} summary > i`).getBoundingClientRect(), end = b.left - from.left - 8, y = (a.top + a.bottom) / 2 - from.top, row = (b.top + b.bottom) / 2 - from.top, gap = end - x;
      return `<path class="${id}" d="M${x.toFixed(1)} ${y.toFixed(1)}h${(gap * 0.3).toFixed(1)}L${(end - gap * 0.22).toFixed(1)} ${row.toFixed(1)}H${end.toFixed(1)}"/>`;
    }).join("");
  };
  const show = () => { const m = money(store.now); patch($("#glass"), glass(m)); patch($("#choices"), choices(m)); patch(list, blocks(m, ranges)); route(); };
  const cups = () => {
    const m = money(store.now);
    for (const e of document.querySelectorAll<HTMLElement>("[data-sum]")) e.textContent = sum(m, e.dataset.sum as Stop);
    for (const e of document.querySelectorAll<HTMLElement>("[data-cup]")) patch(e, cup(m, e.dataset.cup as Stop));
  };
  const soon = lazily($("#straight"), show);
  store.listen(() => {
    soon();
    // the likely ranges take 2,000 runs of the model, so they wait until the hand rests
    list.classList.add("moving"); clearTimeout(later);
    later = setTimeout(() => { ranges = likely(money(store.now)); list.classList.remove("moving"); show(); }, 300);
  });
  store.listen(lazily($(".way-of"), cups));
  show(); cups();
  const sizes = new ResizeObserver(route);
  for (const e of [stage, ...list.children]) sizes.observe(e);
  $("#glass").addEventListener("transitionend", route);
}
