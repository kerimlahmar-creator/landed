// The menus. Each stands in the sentence or the row that it changes, and is as wide as its word.
import { options, PICKS, type PickId } from "./html.ts";
import { money } from "./money.ts";
import { LIMITS, type Choice, type Store } from "./state.ts";

/** Your own tariff starts where the last one stood. */
export const nearest = (c: Choice) => Math.min(LIMITS.own[1], Math.max(LIMITS.own[0], Math.round(c.day === "own" ? c.own : money(c).extra)));

const ruler = document.createElement("span");
ruler.className = "ruler";
export function fitPicks(): void {
  for (const box of document.querySelectorAll<HTMLElement>("[data-pick]")) {
    const select = box.querySelector("select");
    if (!select) continue;
    ruler.style.font = getComputedStyle(select).font;
    ruler.textContent = select.selectedOptions[0]?.textContent ?? "";
    box.style.setProperty("--wide", `${Math.ceil(ruler.getBoundingClientRect().width)}px`);
  }
}

export function startPicks(store: Store): void {
  document.body.append(ruler);
  for (const box of document.querySelectorAll<HTMLElement>("[data-pick]")) {
    const id = box.dataset.pick as PickId, select = document.createElement("select");
    select.ariaLabel = PICKS[id];
    const show = () => {
      const list = options(id, store.now);
      if (select.options.length !== list.length) select.replaceChildren(...list.map((o) => new Option(o.name, o.id)));
      select.value = String(store.now[id]);
    };
    select.addEventListener("change", () => {
      const v = select.value;
      if (id === "day") store.set(v === "own" ? { day: "own", own: nearest(store.now) } : { day: v as Choice["day"] });
      else store.set({ [id]: id === "price" ? +v : id === "band" ? v === "true" : v });
    });
    show();
    box.replaceChildren(select);
    store.listen(show);
  }
  store.listen(fitPicks);
  void document.fonts.ready.then(fitPicks);
}
