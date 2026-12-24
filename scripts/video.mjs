// The film: seven short scenes of the real site.   node scripts/video.mjs [scene ...] [--draft]
// It writes docs/video/landed.mp4, or with names of scenes or --draft a film to look at in test-results/.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { middle, shoot } from "./film.mjs";
import { serve } from "./serve.ts";

const root = join(import.meta.dirname, ".."), asked = process.argv.slice(2).filter((a) => !a.startsWith("--")), draft = process.argv.includes("--draft");
const font = readFileSync(join(root, "node_modules/@fontsource-variable/funnel-display/files/funnel-display-latin-wght-normal.woff2")).toString("base64");
const style = `@font-face { font-family: Funnel; font-weight: 300 800; src: url(data:font/woff2;base64,${font}); }
body { background: #e6e9ed; color: #101417; font: 700 66px/1 Funnel; letter-spacing: -0.02em; }`;

const WINDOW = [1400, 646], all = [{ at: 0, to: [0, 0, 1400] }];
/** A place beside the middle of something. */
const beside = (selector, x, y) => async (site) => { const [a, b] = await middle(selector)(site); return [a + x, b + y]; };
/** Scrolls until this is so many pixels from the top of the window. */
const top = (selector, above) => async (site) => [await site.locator(selector).first().evaluate((e, a) => e.getBoundingClientRect().top + scrollY - a, above)];

const scenes = [
  { name: "glass", page: "", seconds: 5.5, window: WINDOW, wait: "#bottle.drawn", words: [[0, "The price of a $120 pair, in glass"]],
    view: [{ at: 0, to: [325, 195, 650] }, { at: 3.4, takes: 1.6, to: [0, 0, 1400] }],
    pointer: [{ at: 0, to: [700, 470] }, { at: 0.2, takes: 0.6, to: middle("#turn") }, { at: 0.9, takes: 0.6, to: beside("#turn", 170, 6) }, { at: 1.6, takes: 0.9, to: beside("#turn", -150, 0) }, { at: 2.6, takes: 0.5, to: beside("#turn", 20, 4) }], press: [[0.8, 3.1]] },
  { name: "list", page: "", seconds: 6.5, window: WINDOW, wait: "#bottle.drawn", words: [[0, "The store gets the most"], [3.2, "The work of making it costs $5.32"]],
    view: [{ at: 0, to: [0, 0, 1400] }, { at: 0.2, takes: 1.3, to: [850, 222, 530] }, { at: 3, takes: 1.1, to: [850, 345, 530] }] },
  { name: "knob", page: "", seconds: 8, window: WINDOW, wait: "#bottle.drawn", words: [[0, "Raise the tariff, and it runs over"]],
    view: [{ at: 0, to: [215, 125, 880] }, { at: 5.3, takes: 1.4, to: [500, 125, 880] }],
    pointer: [{ at: 0, to: [330, 560] }, { at: 0.4, takes: 0.9, to: middle("#pull") }, { at: 1.7, takes: 3.2, to: beside("#pull", 0, -118) }, { at: 5.4, takes: 0.9, to: beside("#pull", 90, 60) }], press: [[1.5, 5.2]] },
  { name: "who", page: "", seconds: 8, window: WINDOW, wait: "#who", words: [[0, "Who pays for it? Studies are far apart"], [5, "So you set it"]], view: all, scroll: [{ at: 0, to: top("#who", 6) }],
    pointer: [{ at: 0, to: [700, 600] }, { at: 0.5, takes: 0.9, to: middle('[data-set="shopper"][value="12"]') }, { at: 2.8, takes: 0.9, to: middle('[data-set="shopper"][value="100"]') }, { at: 5, takes: 0.7, to: middle("#shopper-part") }, { at: 6, takes: 1.4, to: beside("#shopper-part", -260, 0) }], press: [[1.6, 1.7], [3.9, 4], [5.9, 7.6]] },
  { name: "layers", page: "", seconds: 6, window: WINDOW, wait: "#straight", words: [[0, "Open a layer to see what is in it"]], view: all, scroll: [{ at: 0, to: top("#straight", 6) }],
    pointer: [{ at: 0, to: [900, 600] }, { at: 0.6, takes: 0.9, to: middle("#open .block.brand summary") }], press: [[1.8, 1.9]] },
  { name: "tests", page: "", seconds: 9, window: WINDOW, wait: "#tests", words: [[0, "Tested on real records"], [6, "One of the three tests missed"]], view: all,
    scroll: [{ at: 0, to: top("#tests", 6) }, { at: 1.2, takes: 6.2, to: top("#tests .ledger", 60) }] },
  { name: "end", page: "", seconds: 4, window: WINDOW, wait: "#bottle.drawn", words: [[0, "Landed: who gets your $120?"]], view: all, does: [[0.3, (site) => site.locator("#turn").evaluate((e) => e.click())]] },
];

const unknown = asked.filter((name) => !scenes.some((s) => s.name === name));
if (unknown.length) throw new Error(`No scene is called ${unknown.join(" or ")}. There are ${scenes.map((s) => s.name).join(", ")}.`);
const site = await serve();
try {
  await shoot({ address: site.url, style, scenes: asked.length ? scenes.filter((s) => asked.includes(s.name)) : scenes, to: join(root, asked.length || draft ? "test-results/draft.mp4" : "docs/video/landed.mp4"), every: draft ? 6 : 2, crf: 23 });
} finally { await site.close(); }
process.exit(0);
