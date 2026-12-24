import "@fontsource-variable/funnel-display";
import { changed } from "./html.ts";
import { money } from "./money.ts";
import { patch } from "./patch.ts";
import { startPicks } from "./pick.ts";
import { startShoe } from "./shoe.ts";
import { makeStore, OPENS, outsideOfAddress, readAddress, writeAddress } from "./state.ts";
import { startStraight } from "./straight.ts";
import { startWho } from "./who.ts";

const store = makeStore(readAddress());
let later: ReturnType<typeof setTimeout>, notes = outsideOfAddress(location.search, money(store.now).base);
store.listen((now) => { clearTimeout(later); later = setTimeout(writeAddress, 250, now); });
if (notes.length) { writeAddress(store.now); document.querySelector("#changed")!.classList.add("early"); } // the address has to say what the page shows, and on a phone the note stands above the list

/** What the visitor changed, what the page couldn't show, and the way back to the start. It stands wherever something can be changed. */
const say = () => { for (const e of document.querySelectorAll(".changed")) patch(e, changed(money(store.now), notes)); };
store.listen(() => { notes = []; say(); });
document.addEventListener("click", (e) => {
  const button = (e.target as Element).closest("[data-reset]");
  if (!button) return;
  const section = button.closest("section")!;
  notes = []; store.set(OPENS); say();
  section.querySelector<HTMLElement>(section.id === "bottle" ? "#turn" : "select")!.focus({ preventScroll: true }); // the button is gone, and the keyboard goes on where it was
});
say();

startPicks(store);
startWho(store);
startStraight(store);
document.documentElement.classList.add("on"); // from here on a mistake is no reason to give up the page (index.html)
await startShoe(store);
document.documentElement.classList.add("ready");
