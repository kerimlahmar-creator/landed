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
let later: ReturnType<typeof setTimeout>, notes = outsideOfAddress();
store.listen((now) => { clearTimeout(later); later = setTimeout(writeAddress, 250, now); });
if (notes.length) writeAddress(store.now); // the address has to say what the page shows

/** What the visitor changed, what the page couldn't show, and the way back to the start. */
const say = () => patch(document.querySelector("#changed")!, changed(money(store.now), notes));
store.listen(say);
document.querySelector("#changed")!.addEventListener("click", (e) => {
  if (!(e.target as Element).closest("[data-reset]")) return;
  notes = []; store.set(OPENS); say();
  document.querySelector<HTMLElement>("#turn")!.focus({ preventScroll: true }); // the button is gone, and the keyboard goes on at the shoe
});
say();

startPicks(store, (note) => { notes = note ? [note] : []; say(); });
startWho(store);
startStraight(store);
await startShoe(store);
document.documentElement.classList.add("ready");
