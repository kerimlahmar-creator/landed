// Opens the finished page in Google Chrome and does what visitors do: pull the knob, turn the shoe, pick, type, swipe,
// use only the keyboard, or have a computer without 3D, without scripts, without our letters, or with a slow line.
//   npm run test:page                                builds the site into a temporary folder and looks at that
//   LANDED_URL=https://... node check/page.ts        looks at a page that is already there, such as the public one
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContextOptions, type Page } from "playwright-core";
import { build, preview } from "vite";
import * as html from "../src/page/html.ts";
import { money } from "../src/page/money.ts";
import { readAddress } from "../src/page/state.ts";

// ---------- the page and the browser ----------
const root = join(import.meta.dirname, "..");
async function serve(): Promise<{ url: string; close: () => Promise<void> }> {
  if (process.env.LANDED_URL) return { url: process.env.LANDED_URL, close: async () => {} };
  const outDir = mkdtempSync(join(tmpdir(), "landed-page-"));
  await build({ root, logLevel: "warn", build: { outDir, emptyOutDir: true } });
  const server = await preview({ root, logLevel: "warn", build: { outDir }, preview: { port: 0, host: "127.0.0.1" } });
  return { url: server.resolvedUrls!.local[0]!, close: async () => { await server.close(); rmSync(outDir, { recursive: true, force: true }); } };
}
const site = await serve();
const start = (...args: string[]) => chromium.launch({ channel: "chrome", args }).catch((why: Error) => { console.error(`This check needs Google Chrome. ${why.message.split("\n")[0]}`); process.exit(1); });
const [chrome, flat] = await Promise.all([start(...(process.platform === "darwin" ? ["--use-angle=metal"] : [])), start("--disable-gpu", "--disable-webgl", "--disable-webgl2", "--disable-3d-apis")]);

let done = 0;
const wrong: string[] = [];
const check = (name: string, ok: boolean, what: unknown = "") => { done++; if (!ok) wrong.push(`${name}${what === "" ? "" : `: ${typeof what === "string" ? what : JSON.stringify(what)}`}`); };

interface Look extends BrowserContextOptions { search?: string; browser?: Browser; before?: (p: Page) => Promise<unknown>; ready?: string; quiet?: boolean }
async function open(size: string, { search = "", browser = chrome, before, ready = "#bottle.drawn", quiet = false, ...options }: Look = {}): Promise<Page> {
  const [width, height] = size.split("x").map(Number) as [number, number], phone = width < 600;
  const page = await (await browser.newContext({ viewport: { width, height }, ...(phone ? { hasTouch: true, isMobile: true } : {}), ...options })).newPage();
  page.on("pageerror", (e) => check(`no errors at ${size}${search}`, false, e.message));
  page.on("console", (m) => { if (m.type() === "error" && !quiet) check(`no errors at ${size}${search}`, false, m.text()); });
  await before?.(page);
  await page.goto(site.url + search);
  if (ready) await page.waitForSelector(ready, { timeout: 25_000 });
  await page.waitForTimeout(300);
  return page;
}
const shut = (p: Page) => p.context().close();
const box = async (p: Page, q: string) => (await p.locator(q).first().boundingBox()) ?? { x: NaN, y: NaN, width: NaN, height: NaN };
const middle = async (p: Page, q: string): Promise<[number, number]> => { const r = await box(p, q); return [r.x + r.width / 2, r.y + r.height / 2]; };
const seen = (p: Page, q: string) => p.locator(q).first().isVisible();
const focused = (p: Page) => p.evaluate(() => { const e = document.activeElement!; return e.id || `${e.tagName.toLowerCase()} in ${e.closest("[id]")?.id}`; });
const search = (p: Page) => p.evaluate(() => location.search);
const into = async (p: Page, q: string) => { await p.locator(q).first().evaluate((e) => e.scrollIntoView({ block: "start", behavior: "instant" })); await p.waitForTimeout(250); };

/** The words in a part of the page, with the menus and the numbers as they stand. */
const words = (p: Page, q: string) => p.locator(q).first().evaluate((e) => {
  const now = [...e.querySelectorAll("select, input")].map((x) => (x instanceof HTMLSelectElement ? x.selectedOptions[0]!.textContent! : (x as HTMLInputElement).type === "range" ? "" : (x as HTMLInputElement).value)), copy = e.cloneNode(true) as Element;
  copy.querySelectorAll("select, input").forEach((x, i) => x.replaceWith(now[i]!));
  return copy.innerHTML;
}).then(plainly);
const plainly = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").replace(/([$+]) (?=\d)/g, "$1").replace(/(?<=\d) %/g, "%").trim();
/** Everything on the page is what the model says for the address. */
async function honest(p: Page, where: string): Promise<void> {
  await p.waitForTimeout(400); // the address follows a moment later
  const m = money(readAddress(await search(p)));
  const same = async (q: string, want: string) => { const got = await words(p, q); check(`${where}: ${q} says what the model says`, got === plainly(want), `"${got}" and not "${plainly(want)}"`); };
  await same("#list", html.list(m)); await same("#short", html.first(m)); await same("#base", html.rate(m));
  await into(p, "#straight"); await p.waitForTimeout(500); // the likely ranges wait until the hand rests
  await same("#choices", html.choices(m)); await same("#glass", html.glass(m)); await same("#open", html.blocks(m, html.likely(m)));
  await into(p, "#who");
  await same("#rise", html.rise(m)); await same("#payers", html.payers(m)); await same("#who-says", html.who(m)); await same("#more", html.more(m)); await same("#factory-found", html.studies("factory", m)); await same("#shopper-found", html.studies("shopper", m));
  await into(p, "#how");
  for (const stop of Object.keys(html.STOPS) as html.Stop[]) await same(`[data-sum="${stop}"]`, html.sum(m, stop));
  await p.evaluate(() => scrollTo(0, 0));
}

// ---------- what visitors do ----------
const VISITS: Record<string, () => Promise<void>> = {
  async "the red knob"() {
    const p = await open("1470x860"), [x, y] = await middle(p, "#pull"), old = await words(p, "#list .total b");
    await p.mouse.move(x, y); await p.mouse.down();
    for (let i = 1; i <= 12; i++) await p.mouse.move(x + i * 14, y - i * 5);
    const [, high] = await middle(p, "#pull"); await p.waitForTimeout(500);
    check("the knob stays under the pointer", Math.abs(high - (y - 60)) < 2.5, `${high.toFixed(1)} for ${(y - 60).toFixed(1)}`);
    check("a pull raises the list price at once", (await words(p, "#list .total b")) > old);
    for (let i = 0; i < 10; i++) await p.mouse.move(x + 200, y - 60 - i * 40);
    check("it stops 200 points up", (await words(p, "#rate")) === "220%", await words(p, "#rate"));
    await p.mouse.up();
    check("a pull marks no text and doesn't scroll", await p.evaluate(() => scrollY === 0 && !getSelection()!.toString()));
    await p.waitForTimeout(500); check("the menu says that it is your own", (await words(p, "#list .tariff .pick")) === "Your own");
    await p.focus("#pull"); await p.keyboard.press("Home"); check("Home is the base rate", (await words(p, "#rate")) === "20%");
    await p.keyboard.press("PageUp"); await p.keyboard.press("ArrowUp"); check("the arrow keys move it", (await words(p, "#rate")) === "31%", await words(p, "#rate"));
    await honest(p, "after the knob"); await shut(p);
  },
  async "the shoe"() {
    const p = await open("1470x860"), r = await box(p, "#turn"), x = r.x + r.width / 2, y = r.y + r.height * 0.6, dots = () => p.evaluate(() => [...document.querySelectorAll("#lines circle")].slice(0, 8).map((c) => [+c.getAttribute("cx")!, +c.getAttribute("cy")!] as [number, number]));
    const still = await dots(), back = async () => { const now = await dots(); return now.every(([a, b], i) => Math.hypot(a - still[i]![0], b - still[i]![1]) < 1.5); };
    await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 15; i++) await p.mouse.move(x + i * 22, y);
    await p.waitForTimeout(600); check("the shoe turns with the hand", Math.abs((await dots())[3]![0] - still[3]![0]) > 40);
    await p.mouse.up(); await p.waitForTimeout(6000); check("it swings back to where it stood, and so do its lines", await back()); check("turning it changes nothing else", (await search(p)) === "");
    await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 15; i++) await p.mouse.move(x + i * 70, y); await p.mouse.up();
    await p.waitForTimeout(6500); check("also after more than half a turn", await back());
    await p.focus("#turn"); await p.keyboard.press("Enter"); await p.waitForTimeout(300); check("Enter shakes it", !(await back()));
    for (let i = 0; i < 40 && !(await back()); i++) await p.waitForTimeout(250); // a busy computer takes longer
    check("and it comes to rest", await back()); await shut(p);
  },
  async "with less motion"() {
    const p = await open("1470x860", { reducedMotion: "reduce" }), r = await box(p, "#turn"), dot = () => p.evaluate(() => +document.querySelectorAll("#lines circle")[3]!.getAttribute("cx")!), still = await dot();
    await p.mouse.move(r.x + r.width / 2, r.y + 200); await p.mouse.down(); await p.mouse.move(r.x + r.width / 2 + 200, r.y + 200, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(1500);
    check("with less motion the shoe also comes back", Math.abs((await dot()) - still) < 1.5); await shut(p);
  },
  async "the tube"() {
    const p = await open("1470x860"); await into(p, "#who");
    for (const [id, key] of [["#shopper-part", "shopper"], ["#factory-part", "factory"]] as const) {
      const [x] = await middle(p, id), r = await box(p, `${id} i`), y = r.y + 15;
      await p.mouse.move(x + 6, y); await p.mouse.down(); const [same] = await middle(p, id); await p.mouse.move(x + 6 + 110, y); await p.waitForTimeout(80); const [now] = await middle(p, id); await p.mouse.up();
      check(`the knob for the ${key} doesn't jump, and follows`, Math.abs(same - x) < 1 && Math.abs(now - x - 110) < 8, `${(now - x).toFixed(1)} px`);
    }
    const [, high] = await middle(p, "#tube"); await p.locator('.ask [data-pick="day"] select').selectOption("proposed"); await p.waitForTimeout(400);
    check("another tariff doesn't push the tube away", Math.abs((await middle(p, "#tube"))[1] - high) < 2);
    await p.locator('[data-set="factory"][value="47"]').click(); await p.locator('[data-set="shopper"][value="7"]').click(); await p.waitForTimeout(150);
    check("a study's button is pressed after a click", (await p.locator('[aria-pressed="true"]').evaluateAll((l) => l.map((e) => (e as HTMLButtonElement).value).join())) === "47,7");
    const tube = await box(p, "#tube"); check("and the tube is still in view", tube.y > 0 && tube.y + tube.height < 860, tube);
    const names = await p.locator("#payers li").evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right]; }));
    check("the four names never touch", names.every((n, i) => !i || n[0]! >= names[i - 1]![1]! - 0.5), names);
    await honest(p, "after the tube"); await shut(p);
  },
  async "menus and numbers"() {
    const p = await open("1470x860"), pick = (where: string, id: string, v: string) => p.locator(`${where} [data-pick="${id}"] select`).selectOption(v), price = p.locator('#list [data-pick="price"] input');
    check("nothing is said to be changed at first", (await words(p, "#changed")) === "");
    await pick("#list", "country", "CHN"); await pick("#list", "upper", "plastic"); await pick("#choices", "band", "true"); await honest(p, "plastic from China");
    check("the page says what was changed", (await words(p, "#changed")) === "You changed the country and the shoe. Start over", await words(p, "#changed"));
    await price.fill("80"); check("a typed price counts at once", (await words(p, "#title")) === "Who gets your $80?", await words(p, "#title")); await price.press("Enter"); await honest(p, "for $80");
    await price.fill("1000"); await price.press("Enter"); check("a price that is too high is cut, and that is said", (await price.inputValue()) === "200" && /You asked for a list price of \$1,000\./.test(await words(p, "#changed")), await words(p, "#changed"));
    await p.locator("[data-reset]").click(); await p.waitForTimeout(400);
    check("Start over goes back to the start", (await search(p)) === "" && (await words(p, "#changed")) === "" && (await words(p, "#title")) === "Who gets your $120?"); check("the keyboard goes on at the shoe", (await focused(p)) === "turn", await focused(p));
    await pick("#list", "day", "own"); check("“Your own” beside the shoe leads to the knob", (await focused(p)) === "pull", await focused(p));
    await into(p, "#who"); await pick("#who", "day", "today"); await pick("#who", "day", "own"); check("“Your own” further down leads to the number", (await focused(p)) === "input in who", await focused(p));
    await p.keyboard.type("200"); await p.keyboard.press("Enter"); check("and the number counts", (await words(p, "#rate")) === "220%", await words(p, "#rate")); await honest(p, "with 200 points"); await shut(p);
  },
  async "an address that asks for too much"() {
    const p = await open("1280x800", { search: "?price=1000&country=KHM&tariff=2025-10&factory=99" });
    check("the page says what it can't show", /You asked for a list price of \$1,000\. This page goes from \$40 to \$200, so it shows \$200\. You asked for a factory’s part of 99%\./.test(await words(p, "#changed")), await words(p, "#changed"));
    check("and puts the address right", !/1000|99/.test(await search(p)), await search(p)); await honest(p, "from an address"); await shut(p);
  },
  async "a thumb on a phone"() {
    const p = await open("390x844", { deviceScaleFactor: 2 }), cdp = await p.context().newCDPSession(p), touch = (type: "touchStart" | "touchMove" | "touchEnd", x: number, y: number) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    const swipe = async (x: number, y: number) => { await touch("touchStart", x, y); for (let i = 1; i <= 12; i++) { await touch("touchMove", x + i, y - i * 16); await p.waitForTimeout(12); } await touch("touchEnd", x, y); await p.waitForTimeout(500); };
    const r = await box(p, ".way"), y = r.y + r.height / 2;
    await swipe(r.x + r.width / 2, y); check("a swipe over the slider scrolls and changes nothing", (await search(p)) === "" && (await p.evaluate(() => scrollY)) > 60);
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(200);
    const near = r.x + r.width * Math.sqrt(12.5 / 200); await touch("touchStart", near, y); for (let i = 1; i <= 10; i++) { await touch("touchMove", near + i * 8, y + 1); await p.waitForTimeout(12); } await touch("touchEnd", near, y); await p.waitForTimeout(500);
    const points = +(new URLSearchParams(await search(p)).get("own") ?? NaN); check("a sideways pull moves it", points > 45 && points < 90, points);
    check("the new list price stands right there", (await words(p, "#tag b")) === (await words(p, "#list .total b"))); await honest(p, "on a phone");
    await into(p, "#who"); const knob = await middle(p, "#shopper-part i"), from = await p.evaluate(() => scrollY), old = await words(p, "#shopper-part b"); await swipe(...knob);
    check("a swipe over a knob of the tube scrolls and changes nothing", (await p.evaluate(() => scrollY)) > from + 60 && (await words(p, "#shopper-part b")) === old);
    await p.locator('[data-set="shopper"][value="12"]').evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" })); await p.locator('[data-set="shopper"][value="12"]').tap(); await p.waitForTimeout(300);
    const tube = await box(p, "#tube"); check("a study's button changes the tube, and the tube is in view", (await words(p, "#shopper-part b")) === "12%" && tube.y > 0 && tube.y + tube.height < 844, tube);
    await p.evaluate(() => scrollTo(0, 0)); await p.locator('#list [data-pick="day"] select').selectOption("own"); check("“Your own” leads to the slider", (await focused(p)) === "slide", await focused(p));
    const small = await p.locator("select, input, summary, button:not(#turn)").evaluateAll((l) => l.filter((e) => e.checkVisibility()).map((e) => { const s = getComputedStyle(e, "::after"), high = Math.max(e.getBoundingClientRect().height, parseFloat(s.height) || 0); return [e.id || e.className || e.closest("[data-pick]")?.getAttribute("data-pick") || e.tagName, Math.round(high)] as const; }).filter(([, h]) => h < 32));
    check("everything to tap is big enough", small.length === 0, small); await shut(p);
  },
  async "only the keyboard"() {
    const p = await open("1470x860"), stops: string[] = [];
    for (let i = 0; i < 80; i++) {
      await p.keyboard.press("Tab"); await p.waitForTimeout(25);
      const s = await p.evaluate(() => { const e = document.activeElement!, r = e.getBoundingClientRect(), ring = getComputedStyle(e, "::after").borderColor === "rgb(20, 102, 216)" || [e, e.closest(".pick, .field"), e.querySelector("i")].some((x) => x && getComputedStyle(x).outlineStyle !== "none" && parseFloat(getComputedStyle(x).outlineWidth) >= 2); return { what: e.id || (e as HTMLAnchorElement).href || e.closest("[data-pick]")?.getAttribute("data-pick") || e.textContent!.slice(0, 30), seen: r.bottom > 0 && r.top < innerHeight, ring, name: e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") || e.textContent!.trim() }; });
      if (await p.evaluate(() => document.activeElement === document.body)) break;
      stops.push(s.what); check("whatever has the keyboard is in view, has a ring and a name", s.seen && s.ring && !!s.name, s);
    }
    for (const id of ["turn", "pull", "upper", "country", "day", "price", "factory-part", "shopper-part"]) check(`the keyboard reaches ${id}`, stops.includes(id), stops.slice(0, 12)); await shut(p);
  },
  async "the straight glass"() {
    const p = await open("1280x800"); await into(p, "#straight"); const shown = () => p.locator("details.block[open]").evaluateAll((l) => l.map((e) => e.className.replace("block ", "")).join());
    check("the store is open at first", (await shown()) === "store", await shown()); await p.locator("details.tariff summary").click(); await p.waitForTimeout(300);
    check("a click opens the tariff and shuts the store", (await shown()) === "tariff", await shown());
    const [glass, list] = [await box(p, "#glass"), await box(p, "#open")]; check("glass and list fit into the window", glass.height < 800 && list.height < 800, [glass.height, list.height]);
    const ends = await p.evaluate(() => [...document.querySelectorAll("#threads path")].map((e) => { const id = e.getAttribute("class")!, a = (e as SVGPathElement).getPointAtLength(0), s = document.querySelector("#threads")!.getBoundingClientRect(), r = document.querySelector(`#glass .${id}`)!.getBoundingClientRect(); return [id, a.y + s.top - r.top, r.height] as const; }));
    check("every line starts in its own layer", ends.length === 8 && ends.every(([, y, h]) => y >= -1 && y <= h + 1), ends); await shut(p);
  },
  async "from a wide window to a narrow one, and back"() {
    const p = await open("1280x800"), list = await box(p, "#list"); await p.setViewportSize({ width: 820, height: 1180 }); await p.waitForTimeout(700);
    check("nothing of the red knob stays behind", !(await seen(p, "#pull")) && !(await seen(p, "#scale")) && (await seen(p, "#slide")) && (await p.evaluate(() => [...document.querySelectorAll("#lines path")].slice(-3).every((e) => !e.getAttribute("d")))));
    const shoe = await box(p, "#turn"); check("the whole shoe is in the narrow window", shoe.x > -30 && shoe.x + shoe.width < 850, shoe); check("the list stands under it", (await box(p, "#list")).y > shoe.y + shoe.height * 0.6);
    await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(700); const again = await box(p, "#list"); check("and back again it is as before", Math.abs(again.x - list.x) < 1 && Math.abs(again.y - list.y) < 1 && (await seen(p, "#pull")), again); await shut(p);
  },
  async "our letters don't come"() {
    const p = await open("1280x800", { quiet: true, before: (x) => x.route(/\.woff2/, (r) => r.abort()) }); check("without our letters there is still a shoe and a knob", (await seen(p, "#pull")) && !(await seen(p, ".still"))); await shut(p);
  },
  async "the shoe comes late, or never"() {
    let give = () => {}; const p = await open("1280x800", { quiet: true, ready: "", before: (x) => x.route(/shoe.*\.bin/, async (r) => { await new Promise<void>((go) => { give = go; }); await r.abort(); }) });
    await p.waitForTimeout(1500); check("the page says that the shoe is on its way", (await p.locator("#wait").evaluate((e) => +getComputedStyle(e).opacity)) > 0.9 && /on its way/.test(await words(p, "#wait"))); check("the amounts are there already", (await words(p, "#list .total b")) === "$122.29");
    give(); await p.waitForSelector("#bottle.plain", { timeout: 5000 }); check("then a picture takes its place, and the page says why", (await seen(p, ".still")) && /didn’t load/.test(await words(p, "#hint")), await words(p, "#hint"));
    await p.locator('#list [data-pick="day"] select').selectOption("proposed"); await honest(p, "without the shoe"); await shut(p);
  },
  async "a computer without 3D"() {
    for (const size of ["1280x800", "1440x1000", "390x844"]) {
      const p = await open(size, { browser: flat, ready: "#bottle.plain", quiet: true }); check(`without 3D there is a picture, a reason and a slider at ${size}`, (await seen(p, ".still")) && /can’t draw/.test(await words(p, "#hint")) && (await seen(p, "#slide")));
      await p.locator("#slide").evaluate((e: HTMLInputElement) => { e.value = "100"; e.dispatchEvent(new Event("input", { bubbles: true })); }); check(`the slider works without 3D at ${size}`, /^120% of/.test(await words(p, "#share")), await words(p, "#share"));
      const [still, list] = [await box(p, ".still"), await box(p, "#list")]; check(`the picture isn't under the list at ${size}`, still.x + still.width <= list.x + 1 || still.y + still.height <= list.y + 8 || list.y + list.height <= still.y, [still, list]); await shut(p);
    }
  },
  async "a browser without scripts"() {
    for (const size of ["1280x800", "390x844"]) {
      const p = await open(size, { javaScriptEnabled: false, ready: "#list" }), m = money(readAddress("")), text = plainly(await p.content());
      check(`without scripts the page still says everything at ${size}`, [html.list(m), html.first(m), html.blocks(m, html.likely(m)), html.who(m), html.payers(m), html.studies("shopper", m)].every((part) => text.includes(plainly(part)))); check(`and shows the shoe at ${size}`, await seen(p, ".still")); await shut(p);
    }
  },
};
// Nothing may lie on something else, or stick out of the window, whatever the window and the choice.
const LONG = ["", "?country=CHN&tariff=own&own=200&upper=leather", "?price=1000&country=KHM&tariff=2025-10&shopper=0&factory=0", "?country=CHN&tariff=proposed&upper=plastic&band=1", "?country=IDN&tariff=2024&price=40"];
for (const size of ["320x640", "390x844", "600x960", "768x1024", "820x1180", "900x700", "1024x768", "1280x650", "1440x900", "1920x1080"]) VISITS[`every part has its place at ${size}`] = async () => {
  const p = await open(size), wide = Number(size.split("x")[0]);
  for (const s of LONG) {
    if (s) { await p.goto(site.url + s); await p.waitForSelector("#bottle.drawn"); await p.waitForTimeout(350); }
    const at = `at ${size}${s}`, bad = await p.evaluate(() => {
      const rect = (e: Element) => e.getBoundingClientRect(), out: string[] = [], shown = (q: string) => [...document.querySelectorAll(q)].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.textContent!.trim());
      const across = document.documentElement.scrollWidth - innerWidth; if (across > 0) out.push(`the page is ${across} px too wide`);
      // on the first screen: the parts with words, against each other
      const parts = shown("#short, #list .row, #list .was, #list .over, #by, #changed, #hint, #base");
      parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => { const r = rect(a), s = rect(b), x = Math.min(r.right, s.right) - Math.max(r.left, s.left), y = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top); if (x > 1 && y > 3) out.push(`${a.id || a.className} lies on ${b.id || b.className} by ${Math.round(y)} px`); }));
      for (const e of shown("#title span, #short, #list *, #by, #changed, #base, #payers li, .knob span, #open summary *, .chart *, .big, .verdict, h2, h3")) { const r = rect(e); if (r.right > innerWidth + 1 || r.left < -1) out.push(`${e.id || e.className || e.tagName} "${e.textContent!.slice(0, 20)}" sticks out: ${Math.round(r.left)} to ${Math.round(r.right)}`); }
      // in every row: the name and its amount
      for (const e of document.querySelectorAll("#list .row, #open summary")) { const n = e.querySelector(".name")!, b = e.querySelector("b")!, r = document.createRange(); r.selectNodeContents(n); if (r.getBoundingClientRect().right > rect(b).left + 0.5 && rect(b).top < r.getBoundingClientRect().bottom && !n.querySelector("small")) out.push(`the name runs into the amount: ${n.textContent}`); }
      return out;
    });
    check(`${at}: nothing overlaps or sticks out`, bad.length === 0, bad.slice(0, 4));
  }
  if (wide >= 880 && Number(size.split("x")[1]) < wide) {
    const room = await p.evaluate(() => { const e = document.querySelector("#base")!, line = parseFloat(getComputedStyle(e).lineHeight), foot = document.querySelector("#changed")!.textContent ? "#changed" : "#hint"; return document.querySelector(foot)!.getBoundingClientRect().top - e.getBoundingClientRect().top - 7 * line; });
    check(`at ${size} there is room for seven lines under the rail`, room >= 0, `${room.toFixed(1)} px`); // Safari breaks the lines elsewhere
    const by = await box(p, "#by"), high = Number(size.split("x")[1]); check(`the first screen fits into ${size}`, by.y + by.height <= high, by);
  }
  await shut(p);
};

// ---------- a few at a time, because each of them draws ----------
const only = process.argv[2] ? new RegExp(process.argv[2]) : null, list = Object.entries(VISITS).filter(([name]) => !only || only.test(name)), from = performance.now();
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let next; (next = list.shift()); ) await next[1]().catch((why: Error) => check(next![0], false, why.message.split("\n").slice(0, 3).join(" ")));
}));
await Promise.all([chrome.close(), flat.close(), site.close()]);
console.log(wrong.length ? `${wrong.length} of ${done} checks failed:\n  ${wrong.join("\n  ")}` : `All ${done} checks of the page passed`, `(${Math.round((performance.now() - from) / 1000)} s)`);
process.exit(wrong.length ? 1 : 0);
