import { defineConfig, type Plugin } from "vite";
import * as html from "./src/page/html.ts";
import * as charts from "./src/page/charts.ts";
import { money } from "./src/page/money.ts";
import { OPENS } from "./src/page/state.ts";

/** Writes the numbers of the opening page into index.html, where it says <!--name-->. */
const numbers = (): Plugin => ({
  name: "numbers",
  transformIndexHtml(page) {
    const m = money(OPENS), likely = html.likely(m);
    const parts: Record<string, () => string> = {
      list: () => html.list(m), first: () => html.first(m), choices: () => html.choices(m), glass: () => html.glass(m), blocks: () => html.blocks(m, likely),
      tariff: () => html.tariff(m), rise: () => html.rise(m), who: () => html.who(m), parts: () => html.parts(m), payers: () => html.payers(m), reach: () => html.reach(m), etched: () => html.etched(m),
      factory: () => html.studies("factory", m), shopper: () => html.studies("shopper", m), more: () => html.more(m), liquids: () => `<style>${html.liquids()}</style>`, tubes: charts.tubes, drops: charts.drops, bills: charts.bills,
    };
    return page
      .replace(/<!--(\w+)-->/g, (all, name: string) => { if (!parts[name]) throw new Error(`index.html asks for ${all}, and nothing makes that.`); return parts[name](); })
      .replace(/data-(sum|cup)="(\w+)">/g, (all, what: "sum" | "cup", stop: string) => all + html[what](m, stop as html.Stop));
  },
});

export default defineConfig({
  base: "./", // keeps every address relative, so the site works in any folder of a server
  plugins: [numbers()],
  optimizeDeps: { entries: ["index.html"] }, // or Vite also reads old trials
  build: { target: "es2023", assetsInlineLimit: 0 },
});
