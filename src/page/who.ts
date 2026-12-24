// Who pays for the rise: a glass tube as long as the rise. One knob for the factory's part, one for the shoppers'.
import { usd } from "./boxes.ts";
import { drag, keys } from "./hands.ts";
import { asks, chips, cuts, knob as label, loss, more, parts, payers, reach, rise, source, who } from "./html.ts";
import { lazily } from "./lazily.ts";
import { money } from "./money.ts";
import { patch } from "./patch.ts";
import { fit, LIMITS, type Store } from "./state.ts";

const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector<T>(q)!;

export function startWho(store: Store): void {
  const tube = $("#tube"), knobs = { factory: $("#factory-part"), shopper: $("#shopper-part") }, lost = $("#loss");
  const show = () => {
    const m = money(store.now), [a, b] = cuts(store.now), long = tube.clientWidth, name = Math.min(0.25, 124 / long);
    patch($("#parts"), parts(m)); patch($("#glow"), parts(m)); patch($("#payers"), payers(m, name)); patch($("#reach"), reach(m, name));
    patch($("#who-title"), asks(m)); patch($("#rise"), rise(m)); patch($("#who-says"), who(m)); patch($("#more"), more(m));
    patch(lost, loss(m)); lost.hidden = !lost.textContent;
    for (const of of ["factory", "shopper"] as const) { patch($(`#${of}-set`), chips(of, m)); patch($(`#${of}-found`), source(of, m)); }
    tube.classList.toggle("dry", m.rise === 0);
    for (const [id, at] of [["factory", a], ["shopper", b]] as const) {
      const knob = knobs[id], share = store.now[id], words = knob.querySelector("span")!, right = (1 - at) * long, pay = m.rise < 0 ? "save" : "pay";
      patch(words, label(id, m));
      knob.style.left = `${at * 100}%`; knob.classList.toggle("flip", right < words.offsetWidth + 40 && right < at * long); // to the side with more room, if it doesn't fit at the right
      knob.ariaValueNow = String(share); knob.ariaValueText = id === "factory" ? `The factory ${pay}s ${share}%, ${usd(Math.abs(m.pays.factory))}` : `Shoppers ${pay} ${share}% of the rest, ${usd(Math.abs(m.pays.shoppers))}`;
    }
  };
  const set = (id: "factory" | "shopper", v: number) => store.set({ [id]: fit(id, v) });
  for (const id of ["factory", "shopper"] as const) {
    drag(knobs[id], (down) => {
      const { width } = tube.getBoundingClientRect(), box = knobs[id].getBoundingClientRect(), grip = down.clientX - (box.left + box.right) / 2; // so that it doesn't jump to the finger
      return (e) => {
        if (!e) return;
        const at = (e.clientX - grip - tube.getBoundingClientRect().left) / width, [a] = cuts(store.now);
        set(id, id === "factory" ? at * 100 : ((at - a) / (1 - a)) * 100);
      };
    }, 6);
    keys(knobs[id], LIMITS[id], () => store.now[id], (v) => set(id, v));
  }
  $(".studies").addEventListener("click", (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>("[data-set]");
    if (button) set(button.dataset.set as "factory" | "shopper", +button.value);
  });
  store.listen(lazily($("#who"), show)); // and not only the tube: in a low window the studies are on the screen without it
  new ResizeObserver(show).observe(tube);
  show();
}
