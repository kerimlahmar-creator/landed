// The menus and the numbers to type in. Each stands in the sentence or the row that it changes, and is as wide as its word.
import { FIELDS, MENUS, options, type FieldId, type MenuId } from "./html.ts";
import { money } from "./money.ts";
import { fit, LIMITS, outside, type Choice, type Store } from "./state.ts";

/** Where the red knob stands: the extra points of the tariff that is set. */
export const standing = (c: Choice) => fit("own", c.day === "own" ? c.own : money(c).extra);

const ruler = document.createElement("span");
ruler.className = "ruler";
export function fitPicks(): void {
  for (const box of document.querySelectorAll<HTMLElement>("[data-pick]")) {
    const e = box.querySelector<HTMLSelectElement | HTMLInputElement>("select, input");
    if (!e) continue;
    ruler.style.font = getComputedStyle(e).font;
    ruler.textContent = e instanceof HTMLSelectElement ? (e.selectedOptions[0]?.textContent ?? "") : e.value || "0";
    box.style.setProperty("--wide", `${Math.ceil(ruler.getBoundingClientRect().width)}px`);
  }
}

/** tell: says what a number was cut to when it doesn't fit. */
export function startPicks(store: Store, tell: (note: string | null) => void): void {
  document.body.append(ruler);
  for (const box of document.querySelectorAll<HTMLElement>("[data-pick]")) {
    const id = box.dataset.pick as MenuId | FieldId;
    if (id in MENUS) menu(box, id as MenuId, store); else field(box, id as FieldId, store, tell);
  }
  store.listen(fitPicks);
  void document.fonts.ready.then(fitPicks);
}

function menu(box: HTMLElement, id: MenuId, store: Store): void {
  const select = document.createElement("select"), show = () => { select.value = String(store.now[id]); };
  select.ariaLabel = MENUS[id];
  select.append(...options(id).map((o) => new Option(o.name, o.id)));
  select.addEventListener("change", () => {
    const v = select.value;
    store.set({ [id]: id === "band" ? v === "true" : v });
    if (v === "own") invite(box);
  });
  show();
  box.replaceChildren(select);
  store.listen(show);
}

/** Whoever picks "Your own" is led to where it is set: the number beside the menu, or the red knob. */
function invite(menu: HTMLElement): void {
  const input = menu.parentElement!.querySelector<HTMLInputElement>('[data-pick="own"] input');
  if (input) { input.focus(); input.select(); return; }
  const pull = document.querySelector<HTMLElement>("#pull")!, knob = pull.checkVisibility({ visibilityProperty: true }) ? pull : document.querySelector<HTMLElement>("#slide")!;
  knob.focus({ preventScroll: true });
  const page = document.querySelector("#bottle")!.classList; page.remove("asks"); void document.body.offsetWidth; page.add("asks");
}

function field(box: HTMLElement, id: FieldId, store: Store, tell: (note: string | null) => void): void {
  const [before, after, label] = FIELDS[id], [low, high] = LIMITS[id], input = document.createElement("input");
  Object.assign(input, { type: "number", inputMode: "numeric", min: String(low), max: String(high), step: "1", ariaLabel: label });
  const show = () => {
    if (id === "own") box.hidden = store.now.day !== "own";
    if (document.activeElement !== input || +input.value !== store.now[id]) input.value = String(store.now[id]);
  };
  // a number that fits counts while it is typed. Any other waits until the visitor is done, or "80" would be an 8 first
  input.addEventListener("input", () => { const v = input.valueAsNumber; if (v >= low && v <= high) { tell(null); store.set({ [id]: fit(id, v) }); } else fitPicks(); });
  input.addEventListener("change", () => {
    const v = input.valueAsNumber;
    if (Number.isFinite(v)) { tell(outside(id, v)); store.set({ [id]: fit(id, v) }); }
    input.value = String(store.now[id]); fitPicks();
  });
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") input.blur(); });
  box.replaceChildren(before, input, after);
  show();
  store.listen(show);
}
