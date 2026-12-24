import "@fontsource-variable/funnel-display";
import { startPicks } from "./pick.ts";
import { startShoe } from "./shoe.ts";
import { makeStore, readAddress, writeAddress } from "./state.ts";
import { startStraight } from "./straight.ts";
import { startWho } from "./who.ts";

const store = makeStore(readAddress());
let later: ReturnType<typeof setTimeout>;
store.listen((now) => { clearTimeout(later); later = setTimeout(writeAddress, 250, now); });

startPicks(store);
startWho(store);
startStraight(store);
await startShoe(store);
document.documentElement.classList.add("ready");
