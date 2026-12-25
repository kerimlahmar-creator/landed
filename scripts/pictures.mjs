// Takes the pictures of the README and the one that chats and feeds show beside a link.   node scripts/pictures.mjs
import { mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { serve } from "./serve.ts";

const root = join(import.meta.dirname, ".."), site = await serve();
const browser = await chromium.launch({ channel: "chrome", args: process.platform === "darwin" ? ["--use-angle=metal"] : [] });
async function open([width, height], css = "") {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
  await page.goto(site.url); await page.waitForSelector("#bottle.drawn"); if (css) await page.addStyleTag({ content: css });
  await page.waitForTimeout(4000); // the shoe gets finer while nothing moves
  return page;
}
async function save(page, file, clip) {
  mkdirSync(join(root, file, ".."), { recursive: true });
  await page.screenshot({ path: join(root, file), type: "jpeg", quality: 86, ...(clip ? { clip } : {}) });
  console.log(file, `${Math.round(statSync(join(root, file)).size / 1024)} KB`);
}
/** Around these parts of the page, with some air. */
const around = (page, air, ...parts) => page.evaluate(([air, parts]) => {
  const all = parts.map((q) => document.querySelector(q).getBoundingClientRect()), left = Math.min(...all.map((r) => r.left)) - air, top = Math.min(...all.map((r) => r.top)) - air;
  return { x: Math.max(0, left), y: Math.max(0, top), width: Math.max(...all.map((r) => r.right)) + air - Math.max(0, left), height: Math.max(...all.map((r) => r.bottom)) + air - top };
}, [air, parts]);

// The three charts, side by side
const charts = await open([1500, 700], "#row .rack s { display: none } #row .rack span::before { content: '’' }"); // short years, as on a phone
await charts.evaluate(() => {
  const row = Object.assign(document.createElement("div"), { id: "row" });
  row.append(...["rack", "swarm", "ledger"].map((name) => document.querySelector(`#tests .${name}`))); document.querySelector("#tests").append(row);
  row.style.cssText = `position: fixed; inset: 0 0 auto; z-index: 9; padding: 34px 40px 30px; background: #eff0f0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 56px; align-items: start;`;
});
await charts.waitForTimeout(400);
await save(charts, "docs/pictures/tests.jpg", await around(charts, 0, "#row"));

// Only the question and the shoe: a list of small amounts can't be read in a chat
const card = await open([1440, 860], "#list, #short, #foot, #base, #scale, #pull, #lines, #hint { visibility: hidden !important }"), shoe = await around(card, 0, "#title", "#turn");
const width = shoe.width * 1.34, height = (width * 630) / 1200;
await save(card, "public/preview.jpg", { x: Math.max(0, shoe.x + shoe.width / 2 - width / 2), y: Math.max(0, shoe.y - height * 0.05), width, height });
await browser.close(); await site.close();
process.exit(0);
