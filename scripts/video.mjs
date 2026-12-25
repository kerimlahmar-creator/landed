// The film: seven short scenes of the real site.   node scripts/video.mjs [scene ...] [--draft] [--one]
// It writes public/film/landed.mp4, which plays on the site because GitHub doesn't show a film of this size, and docs/pictures/landed.gif, or with names of scenes or --draft a film to look at in test-results/.
// With --one it films one scene at a time, for a computer that is busy. With --gif it only cuts the moving picture of the README out of the film again.
import { spawnSync } from "node:child_process";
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

/** Where the shoppers' knob stands when they pay this many percent of what the factory leaves. */
const shoppers = (percent) => (site) => site.evaluate((p) => {
  const mid = (q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const from = mid("#factory-part")[0], [now, y] = mid("#shopper-part"), at = +document.querySelector("#shopper-part").getAttribute("aria-valuenow");
  return [from + ((now - from) * p) / at, y];
}, percent);

const scenes = [
  { name: "glass", page: "", seconds: 5.5, window: WINDOW, wait: "#bottle.drawn", words: [[0, "The price of a $120 pair, in glass"]],
    view: [{ at: 0, to: [332, 261, 622] }, { at: 3.4, takes: 1.6, to: [0, 0, 1400] }], // close enough that the headline isn't cut in half
    pointer: [{ at: 0, to: [700, 470] }, { at: 0.2, takes: 0.6, to: middle("#turn") }, { at: 0.9, takes: 0.6, to: beside("#turn", 170, 6) }, { at: 1.6, takes: 0.9, to: beside("#turn", -150, 0) }, { at: 2.6, takes: 0.5, to: beside("#turn", 20, 4) }], press: [[0.8, 3.1]] },
  { name: "list", page: "", seconds: 6.5, window: WINDOW, wait: "#bottle.drawn", words: [[0, "The store gets the most"], [3.2, "The people who put it together cost $5.32"]],
    view: [{ at: 0, to: [0, 0, 1400] }, { at: 0.2, takes: 1.3, to: [870, 249, 510] }, { at: 3, takes: 1.1, to: [870, 362, 510] }],
    pointer: [{ at: 0, to: [1120, 630] }, { at: 1.1, takes: 0.8, to: beside("#list .store b", -58, 2) }, { at: 3.7, takes: 0.8, to: beside("#list .workers b", -58, 2) }] },
  { name: "knob", page: "", seconds: 8, window: WINDOW, wait: "#bottle.drawn", words: [[0, "Raise the tariff, and it runs over"]],
    view: [{ at: 0, to: [12, 152, 1040] }, { at: 5.3, takes: 1.4, to: [360, 152, 1040] }],
    pointer: [{ at: 0, to: [330, 560] }, { at: 0.4, takes: 0.9, to: middle("#pull") }, { at: 1.7, takes: 3.2, to: beside("#pull", 0, -118) }, { at: 5.4, takes: 0.9, to: beside("#pull", 90, 60) }], press: [[1.5, 5.2]] },
  { name: "who", page: "", seconds: 7.5, window: WINDOW, wait: "#who", words: [[0, "Who pays for it? Studies are far apart"], [4.4, "So you set it yourself"]], view: all, scroll: [{ at: 0, to: top("#who", 6) }],
    pointer: [{ at: 0, to: [700, 600] }, { at: 0.4, takes: 0.9, to: middle("#shopper-part") }, { at: 1.7, takes: 2, to: shoppers(12) }, { at: 4.6, takes: 2.2, to: shoppers(100) }], press: [[1.5, 7.4]] },
  { name: "layers", page: "", seconds: 6, window: WINDOW, wait: "#straight", words: [[0, "Open a layer to see what is in it"]], view: [{ at: 0, to: [0, 0, 1400] }, { at: 0.2, takes: 1.2, to: [540, 20, 860] }], scroll: [{ at: 0, to: top("#straight", 6) }],
    pointer: [{ at: 0, to: [900, 600] }, { at: 0.6, takes: 0.9, to: middle("#open .block.brand summary") }], press: [[1.8, 1.9]] },
  { name: "tests", page: "", seconds: 12.5, window: WINDOW, wait: "#tests", words: [[0, "Tested on real records"], [1.9, "Customs records: passed, but not in the newest years"], [5.4, "Factory prices: passed, but only just"], [8.6, "What companies say: missed"]],
    view: [{ at: 0, to: [0, 0, 1400] }, { at: 0.7, takes: 1.3, to: [600, 0, 800] }],
    scroll: [{ at: 0, to: top("#tests", 6) }, { at: 0.7, takes: 1.3, to: top("#tests .rack", 40) }, { at: 4.7, takes: 1.1, to: top("#tests .swarm", 40) }, { at: 7.9, takes: 1.1, to: top("#tests .ledger", 20) }, { at: 10, takes: 1.1, to: top("#tests .ledger", -96) }] },
  { name: "end", page: "", seconds: 4, window: WINDOW, wait: "#bottle.drawn", words: [[0, "Landed: who gets your $120?"]], view: all, does: [[0.3, (site) => site.locator("#turn").evaluate((e) => e.click())]] },
];

const unknown = asked.filter((name) => !scenes.some((s) => s.name === name));
if (unknown.length) throw new Error(`No scene is called ${unknown.join(" or ")}. There are ${scenes.map((s) => s.name).join(", ")}.`);
/** The scene with the red knob, as a moving picture for the README. */
function cut() {
  const scene = scenes.findIndex((s) => s.name === "knob"), from = scenes.slice(0, scene).reduce((sum, s) => sum + s.seconds, 0);
  const colors = "fps=10,scale=880:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=200:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle";
  const { status } = spawnSync("ffmpeg", ["-v", "error", "-y", "-ss", from, "-t", scenes[scene].seconds, "-i", join(root, "public/film/landed.mp4"), "-vf", colors, join(root, "docs/pictures/landed.gif")].map(String), { stdio: "inherit" });
  if (status !== 0) throw new Error("ffmpeg could not make the moving picture.");
}
if (process.argv.includes("--gif")) { cut(); process.exit(0); }

const site = await serve();
try {
  await shoot({ address: site.url, style, scenes: asked.length ? scenes.filter((s) => asked.includes(s.name)) : scenes, to: join(root, asked.length || draft ? "test-results/draft.mp4" : "public/film/landed.mp4"), every: draft ? 6 : 2, crf: 23, atOnce: process.argv.includes("--one") ? 1 : 3 });
  if (!asked.length && !draft) cut();
} finally { await site.close(); }
process.exit(0);
