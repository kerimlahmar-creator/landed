// The menus and the numbers to type in. Each stands in the sentence or the row that it changes, and is as wide as its word.
import { FIELDS, MENUS, options, typed, type FieldId, type MenuId } from "./html.ts";
import { money, pointsFor } from "./money.ts";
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

export function startPicks(store: Store): void {
  document.body.append(ruler);
  for (const box of document.querySelectorAll<HTMLElement>("[data-pick]")) {
    const id = box.dataset.pick as MenuId | FieldId;
    if (id in MENUS) menu(box, id as MenuId, store); else field(box, id as FieldId, store);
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

/** Nothing is written into a field while somebody types in it, or "89.99" turns into "909" on the way. A number that fits counts at once, any other when they are done. */
function field(box: HTMLElement, id: FieldId, store: Store): void {
  const [before, after, label] = FIELDS[id], [low, high] = LIMITS[id], input = document.createElement("input"), note = document.createElement("small");
  Object.assign(input, { type: "number", inputMode: "decimal", step: "1", ariaLabel: label });
  Object.assign(note, { className: "note", role: "status" });
  // a tariff is typed as the whole rate. What is kept are the points on top of the base rate
  const base = () => (id === "own" ? money(store.now).base : 0);
  const take = (v: number) => store.set(id === "own" ? { own: pointsFor(store.now, v) } : { price: fit("price", v) });
  let typing = false;
  const show = () => {
    if (id === "own") box.hidden = store.now.day !== "own";
    if (!typing) { input.value = String(typed(id, money(store.now))); note.textContent = ""; }
  };
  // Whoever comes to the field gets the old number marked, so that what they type takes its place and "90" doesn't become "12090".
  let fresh = false;
  input.addEventListener("pointerdown", () => { fresh = document.activeElement !== input; });
  input.addEventListener("focus", () => input.select());
  input.addEventListener("click", () => { if (fresh) input.select(); fresh = false; });
  input.addEventListener("input", () => {
    typing = true; note.textContent = "";
    const v = input.valueAsNumber, over = v - base();
    if (over >= low && over <= high) take(v);
    fitPicks();
  });
  const done = () => {
    if (!typing) return;
    typing = false;
    const v = input.valueAsNumber, under = base();
    if (Number.isFinite(v)) take(v);
    show();
    if (Number.isFinite(v)) note.textContent = outside(id, v - under, under) ?? ""; // right where it was typed
    fitPicks();
  };
  input.addEventListener("change", done);
  input.addEventListener("blur", done);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") input.blur(); });
  // the note goes when it has been read
  document.addEventListener("pointerdown", (e) => { if (!box.contains(e.target as Node)) note.textContent = ""; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") note.textContent = ""; });
  box.replaceChildren(before, input, after, note);
  show();
  store.listen(show);
}
