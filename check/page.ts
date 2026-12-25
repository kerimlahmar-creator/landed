// Opens the finished page in Google Chrome and does what visitors do: pull the knob, turn the shoe, pick, type, swipe,
// use only the keyboard, or have a computer without 3D, without scripts, without our letters, or with a slow line.
//   npm run test:page                                builds the site into a temporary folder and looks at that
//   node check/page.ts phone                         only the visits with this in their name
//   LANDED_URL=https://... node check/page.ts        looks at a page that is already there, such as the public one
import { AsyncLocalStorage } from "node:async_hooks";
import { chromium, type Browser, type BrowserContextOptions, type Page } from "playwright-core";
import { serve } from "../scripts/serve.ts";
import * as html from "../src/page/html.ts";
import { money } from "../src/page/money.ts";
import { readAddress } from "../src/page/state.ts";

// ---------- the page and the browser ----------
const site = process.env.LANDED_URL ? { url: process.env.LANDED_URL, close: async () => {} } : await serve();
const start = (...args: string[]) => chromium.launch({ channel: "chrome", args }).catch((why: Error) => { console.error(`This check needs Google Chrome. ${why.message.split("\n")[0]}`); process.exit(1); });
const [chrome, flat] = await Promise.all([start(...(process.platform === "darwin" ? ["--use-angle=metal"] : [])), start("--disable-gpu", "--disable-webgl", "--disable-webgl2", "--disable-3d-apis")]);

/** Several visits go on at once, and each keeps its own count. */
interface Visit { done: number; wrong: string[] }
const visit = new AsyncLocalStorage<Visit>();
const check = (name: string, ok: boolean, what: unknown = "", mine = visit.getStore()!) => { mine.done++; if (!ok) mine.wrong.push(`${name}${what === "" ? "" : `: ${typeof what === "string" ? what : JSON.stringify(what)}`}`); };

const DRAWN = "#bottle.drawn";
interface Look extends BrowserContextOptions { search?: string; browser?: Browser; before?: (p: Page) => Promise<unknown>; ready?: string; quiet?: boolean; wait?: number }
async function open(size: string, { search = "", browser = chrome, before, ready = DRAWN, quiet = false, wait = 25_000, ...options }: Look = {}): Promise<Page> {
  const [width, height] = size.split("x").map(Number) as [number, number], phone = width < 600;
  const page = await (await browser.newContext({ viewport: { width, height }, ...(phone ? { hasTouch: true, isMobile: true } : {}), ...options })).newPage();
  const mine = visit.getStore()!;
  page.on("pageerror", (e) => check(`no errors at ${size}${search}`, false, e.message, mine));
  page.on("console", (m) => { if (m.type() === "error" && !quiet) check(`no errors at ${size}${search}`, false, m.text(), mine); });
  await before?.(page);
  await page.goto(site.url + search);
  // A busy computer can take so long that the page gives up on the shoe and offers to try again. So this tries again, like a visitor.
  for (let tries = 1; ready; tries++) {
    await page.waitForSelector(ready === DRAWN ? `${DRAWN}, #bottle.plain` : ready, { timeout: wait });
    if (ready !== DRAWN || tries > 3 || (await page.locator(DRAWN).count())) break;
    await page.waitForTimeout(3000); await page.reload();
  }
  if (ready === DRAWN && !(await page.locator(DRAWN).count())) throw new Error(`the shoe didn't come at ${size}${search}: ${await page.locator("#hint").textContent()}`);
  await page.waitForTimeout(300);
  return page;
}
const shut = (p: Page) => p.context().close();
const box = async (p: Page, q: string) => (await p.locator(q).first().boundingBox()) ?? { x: NaN, y: NaN, width: NaN, height: NaN };
const middle = async (p: Page, q: string): Promise<[number, number]> => { const r = await box(p, q); return [r.x + r.width / 2, r.y + r.height / 2]; };
const seen = (p: Page, q: string) => p.locator(q).first().isVisible();
const focused = (p: Page) => p.evaluate(() => { const e = document.activeElement!; return e.id || `${e.tagName.toLowerCase()} in ${e.closest("[id]")?.id}`; });
const search = (p: Page) => p.evaluate(() => location.search);
/** Types like a person: a click into the field, and then key by key. Nobody marks the old number first, so the page has to. */
const type = async (p: Page, q: string, keys: string, enter = true) => { await p.evaluate(() => (document.activeElement as HTMLElement).blur()); await p.locator(q).click(); await p.keyboard.type(keys, { delay: 15 }); if (enter) await p.keyboard.press("Enter"); };
/** The part lies in the window as a whole. */
const inside = async (p: Page, q: string) => { const r = await box(p, q), { width, height } = p.viewportSize()!; return r.x >= -1 && r.y >= -1 && r.x + r.width <= width + 1 && r.y + r.height <= height + 1; };
const into = async (p: Page, q: string) => { await p.locator(q).first().evaluate((e) => e.scrollIntoView({ block: "start", behavior: "instant" })); await p.waitForTimeout(250); };

/** The words in a part of the page, with the menus and the numbers as they stand. */
const words = (p: Page, q: string) => p.locator(q).first().evaluate((e) => {
  const now = [...e.querySelectorAll("select, input")].map((x) => (x instanceof HTMLSelectElement ? x.selectedOptions[0]!.textContent! : (x as HTMLInputElement).type === "range" ? "" : (x as HTMLInputElement).value)), copy = e.cloneNode(true) as Element;
  copy.querySelectorAll(".note").forEach((x) => x.remove());
  copy.querySelectorAll("select, input").forEach((x, i) => x.replaceWith(now[i]!));
  return copy.innerHTML;
}).then(plainly);
const plainly = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").replace(/([$+]) (?=\d)/g, "$1").replace(/(?<=\d) %/g, "%").trim();
/** Everything on the page is what the model says for the address. */
async function honest(p: Page, where: string): Promise<void> {
  await p.waitForTimeout(400); // the address follows a moment later
  const m = money(readAddress(await search(p)));
  const same = async (q: string, want: string) => { const got = await words(p, q); check(`${where}: ${q} says what the model says`, got === plainly(want), `"${got}" and not "${plainly(want)}"`); };
  await same("#list", html.list(m)); await same("#short", html.first(m)); await same("#base", html.rate(m)); await same("#rate", html.pulled(m));
  const scale = await p.locator("#scale span").allTextContents(), { marks, low, high } = html.rail(m);
  check(`${where}: the rail has the model's rates`, !scale.length || scale.join() === [...marks.map((k) => `${k.name} ${k.percent}%`), low, high].join(), scale);
  await into(p, "#straight"); await p.waitForTimeout(500); // the likely ranges wait until the hand rests
  await same("#choices", html.choices(m)); await same("#glass", html.glass(m)); await same("#open", html.blocks(m, html.likely(m)));
  await into(p, "#who");
  await same("#rise", html.rise(m)); await same("#payers", html.payers(m)); await same("#who-says", html.who(m)); await same("#more", html.more(m)); await same("#who-title", html.asks(m)); await same("#loss", html.loss(m));
  for (const part of ["factory", "shopper"] as const) {
    await same(`#${part}-part span`, html.knob(part, m)); await same(`#${part}-set`, html.chips(part, m)); await same(`#${part}-found`, html.source(part, m));
    const pressed = await p.locator(`#${part}-set [aria-pressed="true"]`).evaluateAll((l) => l.map((e) => (e as HTMLButtonElement).value)), has = html.chips(part, m).includes(`value="${m.choice[part]}"`);
    check(`${where}: the pressed button is what is set`, pressed.join() === (has ? String(m.choice[part]) : ""), [part, pressed, m.choice[part]]);
  }
  await into(p, "#how");
  for (const stop of Object.keys(html.STOPS) as html.Stop[]) await same(`[data-sum="${stop}"]`, html.sum(m, stop));
  await p.evaluate(() => scrollTo(0, 0));
}

// ---------- what visitors do ----------
const VISITS: Record<string, () => Promise<void>> = {
  async "the red knob"() {
    const p = await open("1470x860"), [x, y] = await middle(p, "#pull"), old = await words(p, "#list .total b");
    check("the number at the knob is the tariff of today, and says so", (await words(p, "#rate")) === "32.5% Dec 2026", await words(p, "#rate"));
    await p.mouse.move(x, y); await p.mouse.down();
    for (let i = 1; i <= 12; i++) await p.mouse.move(x + i * 14, y - i * 5);
    const [, high] = await middle(p, "#pull"); await p.waitForTimeout(500);
    check("the knob stays under the pointer", Math.abs(high - (y - 60)) < 2.5, `${high.toFixed(1)} for ${(y - 60).toFixed(1)}`);
    check("a pull raises the list price at once", (await words(p, "#list .total b")) > old);
    for (let i = 0; i < 10; i++) await p.mouse.move(x + 200, y - 60 - i * 40);
    check("it stops 200 points up", (await words(p, "#rate")) === "220% Your own", await words(p, "#rate"));
    await p.mouse.up();
    check("a pull marks no text and doesn't scroll", await p.evaluate(() => scrollY === 0 && !getSelection()!.toString()));
    await p.waitForTimeout(500); check("the menu says that it is your own", (await words(p, "#list .tariff .pick")) === "Your own");
    await p.focus("#pull"); await p.keyboard.press("Home"); check("Home is the base rate, which was the tariff of 2024", (await words(p, "#rate")) === "20% 2024", await words(p, "#rate"));
    await p.keyboard.press("PageUp"); await p.keyboard.press("ArrowUp"); check("the arrow keys move it", (await words(p, "#rate")) === "31% Your own", await words(p, "#rate"));
    await honest(p, "after the knob"); await shut(p);
  },
  async "the shoe"() {
    const p = await open("1470x860"), r = await box(p, "#turn"), x = r.x + r.width / 2, y = r.y + r.height * 0.6, dots = () => p.evaluate(() => [...document.querySelectorAll("#lines circle")].slice(0, 8).map((c) => [+c.getAttribute("cx")!, +c.getAttribute("cy")!] as [number, number]));
    const still = await dots(), back = async () => { const now = await dots(); return now.every(([a, b], i) => Math.hypot(a - still[i]![0], b - still[i]![1]) < 1.5); };
    const rests = async () => { for (let i = 0; i < 140 && !(await back()); i++) await p.waitForTimeout(250); return back(); }; // while other visits use the graphics chip too, this takes longer
    await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 15; i++) await p.mouse.move(x + i * 22, y);
    await p.waitForTimeout(600); check("the shoe turns with the hand", Math.abs((await dots())[3]![0] - still[3]![0]) > 40);
    await p.mouse.up(); check("it swings back to where it stood, and so do its lines", await rests()); check("turning it changes nothing else", (await search(p)) === "");
    await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 15; i++) await p.mouse.move(x + i * 70, y); await p.mouse.up(); await p.waitForTimeout(400);
    check("also after more than half a turn", await rests());
    await p.focus("#turn"); await p.keyboard.press("Enter"); await p.waitForTimeout(300); check("Enter shakes it", !(await back())); check("and it comes to rest", await rests()); await shut(p);
  },
  async "every line ends in its own liquid"() {
    for (const s of ["", "?tariff=proposed", "?tariff=own&own=150", "?country=CHN&tariff=own&own=0", "?price=40&tariff=own&own=60"]) {
      const p = await open("1470x860", { search: s, reducedMotion: "reduce" }); await p.waitForTimeout(2500); // until the picture has come to rest
      await p.addStyleTag({ content: "#lines, #turn, #list, #short { visibility: hidden !important }" });
      const ends = await p.evaluate(() => [...document.querySelectorAll("#lines circle")].slice(0, 8).map((c) => [+c.getAttribute("cx")!, +c.getAttribute("cy")!, c.getAttribute("fill")!, (c.parentElement as Element as SVGGElement).style.opacity !== "0"] as const)).then((l) => l.filter(([, , , shown], i) => shown && i !== 3 && i !== 7)); // the freight is as thin as the line, and the discount is clear
      const shot = (await p.screenshot()).toString("base64"), off = await p.evaluate(async ([png, ends]) => {
        const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob()), g = new OffscreenCanvas(picture.width, picture.height).getContext("2d")!; g.drawImage(picture, 0, 0);
        const hue = ([r, g, b]: number[]) => { const most = Math.max(r!, g!, b!), wide = most - Math.min(r!, g!, b!); return { hue: 60 * (!wide ? 0 : most === r ? ((g! - b!) / wide + 6) % 6 : most === g ? (b! - r!) / wide + 2 : (r! - g!) / wide + 4), full: wide / (most || 1) }; };
        return ends.map(([x, y, dye]) => { const here = hue([...g.getImageData(Math.round(x) - 4, Math.round(y), 1, 1).data]), own = hue([1, 3, 5].map((i) => parseInt(dye.slice(i, i + 2), 16))), turn = Math.abs(here.hue - own.hue); return { off: Math.round(Math.min(turn, 360 - turn)), full: +here.full.toFixed(2) }; });
      }, [shot, ends] as const);
      check(`the line of every layer ends in its color with ${s || "the first page"}`, ends.length >= 5 && off.every((d) => d.off < 30 && d.full > 0.2), off); await shut(p);
    }
  },
  async "with less motion"() {
    const p = await open("1470x860", { reducedMotion: "reduce" }), r = await box(p, "#turn"), dot = () => p.evaluate(() => +document.querySelectorAll("#lines circle")[3]!.getAttribute("cx")!), still = await dot();
    await p.mouse.move(r.x + r.width / 2, r.y + 200); await p.mouse.down(); await p.mouse.move(r.x + r.width / 2 + 200, r.y + 200, { steps: 8 }); await p.mouse.up();
    for (let i = 0; i < 20 && Math.abs((await dot()) - still) >= 1.5; i++) await p.waitForTimeout(250);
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
  // The tube is off the screen in a low window. So what a button does has to stand beside the button.
  ...Object.fromEntries(["1280x680", "1280x600", "375x635"].map((size) => [`a study's button in a low window, ${size}`, async () => {
    const p = await open(size);
    for (const [part, value, says] of [["shopper", "12", /^12% of the rest is \$0\.39\./], ["shopper", "45", /^45% of the rest is \$1\.47\./], ["factory", "36", /^36% is \$1\.\d\d\./]] as const) {
      const button = p.locator(`[data-set="${part}"][value="${value}"]`); await button.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" })); await p.waitForTimeout(150); await button.click(); await p.waitForTimeout(150);
      const text = await words(p, `#${part}-found`); check(`its amount and its study are in the window after a click at ${size}`, says.test(text) && (await inside(p, `#${part}-found`)) && (await inside(p, `#${part}-set`)), text);
    }
    await shut(p);
  }])),
  async "menus and numbers"() {
    const p = await open("1470x860"), pick = (where: string, id: string, v: string) => p.locator(`${where} [data-pick="${id}"] select`).selectOption(v), price = '#list [data-pick="price"] input', note = (where: string) => words(p, `${where} [data-pick="price"] .note`), title = () => words(p, "#title");
    check("nothing is said to be changed at first", (await words(p, "#changed")) === "");
    await pick("#list", "country", "CHN"); await pick("#list", "upper", "plastic");
    check("plastic starts as the common kind, with its 20%", (await words(p, '#choices [data-pick="band"]')) === "an ordinary one" && /^Base rate 20%/.test(await words(p, "#open .tariff dl")), await words(p, "#open .tariff dl"));
    await pick("#choices", "band", "false"); await p.waitForTimeout(400); check("and nearly all plastic pays 6%", /^Base rate 6%/.test(await words(p, "#open .tariff dl")), await words(p, "#open .tariff dl")); await honest(p, "plastic from China");
    check("the page says what was changed", (await words(p, "#changed")) === "You changed the country and the shoe. Start over", await words(p, "#changed"));
    // a price, key by key
    await type(p, price, "80", false); check("a typed price counts at once", (await title()) === "Who gets your $80?", await title()); await p.keyboard.press("Enter"); await honest(p, "for $80");
    check("the pair that is shown is the one that cost this in 2024", (await words(p, "#list .was")) === "It was $80 in 2024", await words(p, "#list .was"));
    await type(p, price, "89.99", false); check("nothing is written into the field while somebody types", (await p.locator(price).inputValue()) === "89.99", await p.locator(price).inputValue());
    await p.keyboard.press("Enter"); check("$89.99 is $90, and no reason to complain", (await title()) === "Who gets your $90?" && (await p.locator(price).inputValue()) === "90" && (await note("#list")) === "" && /^You changed/.test(await words(p, "#changed")), [await title(), await note("#list")]);
    await type(p, price, "", false); await p.keyboard.press("Delete"); await p.locator(price).blur(); check("an empty field goes back to its number", (await p.locator(price).inputValue()) === "90");
    // too much, and the reason right where it was typed
    await type(p, price, "1000"); check("a price that is too high is cut, and that is said beside it", (await p.locator(price).inputValue()) === "250" && (await note("#list")) === "This page goes from $40 to $250, so it shows $250." && (await inside(p, '#list [data-pick="price"] .note')), await note("#list"));
    await p.keyboard.press("Escape"); check("Escape takes the note away", (await note("#list")) === "", await note("#list")); await type(p, price, "1000"); await p.mouse.click(...(await middle(p, "#short"))); check("and so does a click elsewhere", (await note("#list")) === "", await note("#list")); await type(p, price, "1000");
    await pick("#list", "country", "VNM"); check("the next change takes the note away", (await note("#list")) === "", await note("#list"));
    await into(p, "#straight"); await type(p, '#choices [data-pick="price"] input', "20"); check("further down it stands beside the field there", (await note("#choices")) === "This page goes from $40 to $250, so it shows $40." && (await inside(p, '#choices [data-pick="price"] .note')) && (await note("#list")) === "", await note("#choices"));
    // back to the start, from every section
    for (const [where, goes] of [["#straight", "select in choices"], ["#who", "select in who"], ["#bottle", "turn"]] as const) {
      await pick("#list", "country", "IND"); await into(p, where); check(`${where} says what was changed, and has a way back`, /the country.*Start over$/.test(await words(p, `${where} .changed`)), await words(p, `${where} .changed`));
      await p.locator(`${where} [data-reset]`).click(); await p.waitForTimeout(400);
      check(`Start over goes back to the start from ${where}`, (await search(p)) === "" && (await words(p, "#changed")) === "" && (await title()) === "Who gets your $120?"); check(`and the keyboard goes on there`, (await focused(p)) === goes, await focused(p));
    }
    // a tariff of one's own is typed as the whole rate
    await pick("#list", "day", "own"); check("“Your own” beside the shoe leads to the knob", (await focused(p)) === "pull", await focused(p));
    await into(p, "#who"); await pick("#who", "day", "today"); await pick("#who", "day", "own"); check("“Your own” further down leads to the number", (await focused(p)) === "input in who", await focused(p));
    await p.keyboard.type("32.5"); await p.keyboard.press("Enter"); check("whoever types 32.5% gets 32.5%", /^32\.5% /.test(await words(p, "#rate")) && (await words(p, "#list .tariff b")) === "$9.17", [await words(p, "#rate"), await words(p, "#list .tariff b")]); await honest(p, "with 32.5%");
    await into(p, "#who"); await type(p, '#who [data-pick="own"] input', "500"); const own = await words(p, '#who [data-pick="own"] .note');
    check("and a tariff that is too high is cut to what the knob can do", own === "This page goes from 20% to 220%, so it shows 220%." && (await words(p, "#rate")) === "220% Your own", own); await honest(p, "with 200 points"); await shut(p);
  },
  async "an address that asks for too much, or for what isn't there"() {
    const p = await open("1280x800", { search: "?price=1000&country=XYZ&tariff=2025-10&factory=99" }), said = await words(p, "#changed");
    for (const s of ["This link asks for a list price of $1,000. This page goes from $40 to $250, so it shows $250.", "This link asks for “XYZ” as a country, and this page doesn’t have that.", "This link asks for a factory’s part of 99%."]) check("the page says what it can't show", said.includes(s), said);
    check("and puts the address right", !/1000|99|XYZ/.test(await search(p)), await search(p)); await honest(p, "from an address"); await shut(p);
    // a phone shows it above the list, and the list stays where it is when the words change
    const f = await open("390x844", { search: "?price=1000&country=XYZ" }), high = (await box(f, "#list")).y; check("on a phone it can be read at once", (await inside(f, "#changed")) && /XYZ/.test(await words(f, "#changed")), await box(f, "#changed"));
    await f.locator('#list [data-pick="upper"] select').selectOption("leather"); await f.waitForTimeout(400); check("and nothing jumps when it goes", (await box(f, "#list")).y === high && /^Changed: the price and the shoe\. /.test(await words(f, "#changed")), [(await box(f, "#list")).y, high]); await shut(f);
    // choices that came with a link aren't the visitor's own
    const l = await open("1280x800", { search: "?price=90&country=CHN" }), says = () => words(l, "#changed"); check("a link with changes says so", (await says()) === "This link comes with changes: the price and the country. Start over", await says());
    await l.locator('#list [data-pick="upper"] select').selectOption("leather"); check("and then nobody is named", (await says()) === "Changed: the price, the country and the shoe. Start over", await says());
    await l.locator("#changed [data-reset]").click(); await l.locator('#list [data-pick="country"] select').selectOption("IND"); check("from the start on, it is the visitor again", (await says()) === "You changed the country. Start over", await says()); await shut(l);
  },
  async "the finish"() {
    // the paper behind the shoe is one piece, without the edges of the box that the shoe is drawn in
    const p = await open("390x844", { deviceScaleFactor: 2, reducedMotion: "reduce" }); await p.waitForTimeout(2500);
    const shot = (await p.screenshot()).toString("base64"), steps = await p.evaluate(async (png) => {
      const image = new Image(); image.src = `data:image/png;base64,${png}`; await image.decode(); const c = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height }), g = c.getContext("2d")!; g.drawImage(image, 0, 0);
      const tone = Array.from({ length: 28 }, (_, i) => { const d = g.getImageData(2, 90 + i * 10, 14, 10).data; let sum = 0; for (let k = 0; k < d.length; k += 4) sum += d[k]!; return sum / (d.length / 4); }); // down the left margin, where there are no letters
      return tone.slice(1).map((t, i) => Math.abs(t - tone[i]!));
    }, shot);
    check("the paper behind the shoe has no edges", Math.max(...steps) < 1, Math.max(...steps)); await shut(p);
    for (const size of ["375x812", "820x1180", "1280x800"]) {
      const q = await open(size); await q.locator('#by a[href="#lean"]').click(); await q.waitForTimeout(900); const top = (await box(q, "#lean")).y; check(`the link to the tests leaves room above their first words at ${size}`, top > 20 && top < 140, top);
      await into(q, "#open .materials"); await q.locator("#open .materials summary").click(); await q.waitForTimeout(300);
      const right = await q.evaluate(() => ["#open .materials summary b", "#open .materials dd"].map((s) => document.querySelector(s)!.getBoundingClientRect().right)); check(`the amounts in a layer stand under its own at ${size}`, Math.abs(right[0]! - right[1]!) < 2, right); await shut(q);
    }
  },
  async "a tariff that falls"() {
    const p = await open("1470x860", { search: "?country=CHN&tariff=own&own=0" });
    check("nothing runs over, and the page says what is missing", /^The shoe is \$\d\.\d\d short of full$/.test(await words(p, "#list .over")) && (await p.locator("#lines g").nth(8).evaluate((e) => (e as SVGGElement).style.opacity)) === "0", await words(p, "#list .over"));
    check("it asks who saves", (await words(p, "#who-title")) === "Who saves when it falls?" && /saves/.test(await words(p, "#factory-part span"))); await honest(p, "with a lower tariff"); await shut(p);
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
    await into(p, "#who"); const knob = await middle(p, "#shopper-part i"), from = await p.evaluate(() => scrollY), old = await words(p, "#shopper-part span"); await swipe(...knob);
    check("a swipe over a knob of the tube scrolls and changes nothing", (await p.evaluate(() => scrollY)) > from + 60 && (await words(p, "#shopper-part span")) === old);
    await p.locator('[data-set="shopper"][value="12"]').evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" })); await p.locator('[data-set="shopper"][value="12"]').tap(); await p.waitForTimeout(300);
    check("a study's button changes the tube, and says so beside it", (await words(p, "#shopper-part span")) === "Shoppers pay 12% of the rest" && (await p.evaluate(() => { const r = document.querySelector("#shopper-found")!.getBoundingClientRect(); return r.top > 0 && Math.min(innerHeight, r.bottom) - r.top > Math.min(r.height, 72); })), await words(p, "#shopper-part span")); // three lines of it: the amount, and what the study looked at
    await p.evaluate(() => scrollTo(0, 0)); await p.locator('#list [data-pick="day"] select').selectOption("own"); check("“Your own” leads to the slider", (await focused(p)) === "slide", await focused(p));
    const small = await p.locator("select, input, summary, button:not(#turn)").evaluateAll((l) => l.filter((e) => e.checkVisibility()).map((e) => { const s = getComputedStyle(e, "::after"), high = Math.max(e.getBoundingClientRect().height, parseFloat(s.height) || 0); return [e.id || e.className || e.closest("[data-pick]")?.getAttribute("data-pick") || e.tagName, Math.round(high)] as const; }).filter(([, h]) => h < 32));
    check("everything to tap is big enough", small.length === 0, small); await shut(p);
  },
  async "only the keyboard"() {
    const p = await open("1470x860"), stops: string[] = [];
    for (let i = 0; i < 150; i++) {
      await p.keyboard.press("Tab"); await p.waitForTimeout(25);
      const s = await p.evaluate(() => { const e = document.activeElement!, r = e.getBoundingClientRect(), ring = getComputedStyle(e, "::after").borderColor === "rgb(20, 102, 216)" || [e, e.closest(".pick, .field"), e.querySelector("i")].some((x) => x && getComputedStyle(x).outlineStyle !== "none" && parseFloat(getComputedStyle(x).outlineWidth) >= 2); return { what: e.id || (e as HTMLAnchorElement).href || e.closest("[data-pick]")?.getAttribute("data-pick") || e.textContent!.slice(0, 30), seen: r.bottom > 0 && r.top < innerHeight, ring, name: e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") || e.textContent!.trim() }; });
      if (await p.evaluate(() => document.activeElement === document.body)) break;
      stops.push(s.what); check("whatever has the keyboard is in view, has a ring and a name", s.seen && s.ring && !!s.name, s);
    }
    for (const id of ["turn", "pull", "upper", "country", "day", "price", "factory-part", "shopper-part", "All twelve studies", "All ten studies", "All 30 shoes"]) check(`the keyboard reaches ${id}`, stops.includes(id), stops); await shut(p);
  },
  async "the straight glass"() {
    const p = await open("1280x800"); await into(p, "#straight"); const shown = () => p.locator("details.block[open]").evaluateAll((l) => l.map((e) => e.id.slice(3)).join());
    check("the store is open at first", (await shown()) === "store", await shown()); await p.locator("details.tariff summary").click(); await p.waitForTimeout(300);
    check("a click opens the tariff and shuts the store", (await shown()) === "tariff", await shown());
    const [glass, list] = [await box(p, "#glass"), await box(p, "#open")]; check("glass and list fit into the window", glass.height < 800 && list.height < 800, [glass.height, list.height]);
    const ends = await p.evaluate(() => [...document.querySelectorAll("#threads path")].map((e) => { const id = e.classList[0]!, a = (e as SVGPathElement).getPointAtLength(0), s = document.querySelector("#threads")!.getBoundingClientRect(), r = document.querySelector(`#glass .${id}`)!.getBoundingClientRect(); return [id, a.y + s.top - r.top, r.height] as const; }));
    check("every line starts in its own layer", ends.length === 8 && ends.every(([, y, h]) => y >= -1 && y <= h + 1), ends);
    // whichever of the three somebody points at, the layer, its line and its row light up together
    const lit = () => p.locator(".stage .lit").evaluateAll((l) => l.map((e) => `${e.tagName.toLowerCase()} ${["materials", "brand", "store"].find((id) => e.classList.contains(id))}`).sort().join());
    await p.locator("#glass .stand.brand").hover(); check("a layer lights up with its line and its row", (await lit()) === "details brand,i brand,path brand", await lit()); await p.locator("#open .store summary").hover(); check("and so does a row", (await lit()) === "details store,i store,path store", await lit());
    await p.locator("#straight-title").hover(); check("and nothing stays lit", (await lit()) === "", await lit());
    const from = await p.evaluate(() => scrollY), there = await inside(p, "#open .brand summary"); await p.locator("#glass .stand.brand").click(); await p.waitForTimeout(400); check("the page stays where it is when the row is in view", there && (await p.evaluate(() => scrollY)) === from, [there, from]);
    for (const id of ["materials", "brand"]) { await p.locator(`#glass .stand.${id}`).click(); await p.waitForTimeout(200); check(`a click on a layer in the glass opens its row: ${id}`, (await shown()) === id && (await inside(p, `#open .${id} summary`)), await shown()); }
    await p.evaluate(() => scrollTo(0, 0)); await p.locator("#list .workers .name a").first().click(); await p.waitForTimeout(700);
    check("a name beside the shoe leads to its row, and that is open", (await shown()) === "workers" && (await inside(p, "#open .workers summary")), await shown()); await shut(p);
  },
  async "a row on a phone stays under the finger"() {
    const p = await open("375x812"); await into(p, "#open");
    for (const id of ["tariff", "workers", "store", "materials", "discount"]) {
      const row = p.locator(`#open .${id} summary`); await row.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" })); await p.waitForTimeout(200);
      const old = await box(p, `#open .${id} summary`); await row.tap(); await p.waitForTimeout(300); const now = await box(p, `#open .${id} summary`);
      check(`the row for the ${id} doesn't move when it opens`, Math.abs(now.y - old.y) < 2 && (await p.locator(`#open .${id}[open]`).count()) === 1, `${(now.y - old.y).toFixed(1)} px`);
    }
    await shut(p);
  },
  async "the labels in the charts"() {
    for (const size of ["320x640", "375x812", "820x1180", "1280x800"]) {
      const p = await open(size), drops = p.locator(".swarm .drop"), out: string[] = []; await into(p, ".swarm");
      for (let i = 0; i < (await drops.count()); i++) {
        await drops.nth(i).hover({ force: true });
        const s = await drops.nth(i).evaluate((e) => { const tip = getComputedStyle(e, "::after"), r = e.getBoundingClientRect(), wide = parseFloat(tip.width) + (tip.boxSizing === "border-box" ? 0 : parseFloat(tip.paddingLeft) + parseFloat(tip.paddingRight)), from = r.left + r.width / 2 - (parseFloat((e as HTMLElement).style.getPropertyValue("--x")) / 100) * wide; return { text: tip.content, from, to: from + wide, window: innerWidth }; });
        if (!/\$\d/.test(s.text) || !(s.from >= 0 && s.to <= s.window)) out.push(`${s.text} ${Math.round(s.from)} to ${Math.round(s.to)}`);
      }
      check(`every shoe says its name and its prices inside the window at ${size}`, (await drops.count()) === 30 && !out.length, out.slice(0, 4));
      const axis = await p.evaluate(() => { const one = [...document.querySelectorAll(".ledger .axis li")].find((e) => e.textContent === "1")!.getBoundingClientRect(), lane = document.querySelector(".ledger .lane")!, r = lane.getBoundingClientRect(); return (one.left + one.right) / 2 - r.left - parseFloat(getComputedStyle(lane, "::before").left); });
      check(`the 1 stands under its line at ${size}`, Math.abs(axis) < 1.6, axis); await shut(p);
    }
  },
  // A minus sign alone at the end of a line made a loss look like a profit.
  async "a minus sign stays with its amount"() {
    for (const size of ["320x640", "360x740", "375x812", "390x844", "430x932", "820x1180", "1280x800"]) {
      const p = await open(size, { search: "?price=40&country=IND&use=casual&tariff=own&own=200&shopper=0&factory=0" }); await into(p, "#straight"); await p.waitForTimeout(500); // the likely ranges come a moment later
      const lines = await p.evaluate(() => { const out: string[] = []; let all = 0; const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n; (n = walk.nextNode()); ) for (const m of n.nodeValue!.matchAll(/−\$[\d,.]+/g)) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const tops = new Set([...r.getClientRects()].map((x) => Math.round(x.top))); if (tops.size) all++; if (tops.size > 1) out.push(`${m[0]} in ${n.parentElement!.outerHTML.slice(0, 60)}`); } return { out, all }; });
      check(`at ${size} no minus sign is left behind`, lines.out.length === 0 && lines.all >= 3, lines); await shut(p);
    }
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
    give(); await p.waitForSelector("#bottle.plain", { timeout: 9000 }); check("then a picture takes its place, and the page says why", (await seen(p, ".still")) && /didn’t load.*Try again$/.test(await words(p, "#hint")), await words(p, "#hint"));
    await p.locator('#list [data-pick="day"] select').selectOption("proposed"); await honest(p, "without the shoe"); await shut(p);
  },
  async "a slow line"() {
    // 45 kB a second, as on a bad phone connection. The shoe alone takes longer than any limit there was
    const p = await open("1280x800", { ready: "#list .total b", wait: 60_000, before: async (x) => { const c = await x.context().newCDPSession(x); await c.send("Network.enable"); await c.send("Network.emulateNetworkConditions", { offline: false, latency: 300, downloadThroughput: 45_000, uploadThroughput: 45_000 }); } }), from = performance.now();
    await p.waitForSelector(`${DRAWN}, #bottle.plain`, { timeout: 120_000 }); check("on a slow line the shoe comes late, but it comes", (await p.locator(DRAWN).count()) === 1, `${Math.round((performance.now() - from) / 1000)} s, ${await words(p, "#hint")}`); await shut(p);
  },
  async "a tab that nobody looks at yet"() {
    const p = await open("1280x800", { ready: "", before: (x) => x.addInitScript(() => { let away = true; Object.defineProperty(document, "hidden", { get: () => away, configurable: true }); Object.defineProperty(document, "visibilityState", { get: () => (away ? "hidden" : "visible"), configurable: true }); Object.assign(window, { look: () => { away = false; document.dispatchEvent(new Event("visibilitychange")); } }); }) });
    await p.waitForTimeout(8000); check("the page doesn't give up on the shoe while nobody looks", (await p.locator("#bottle.plain").count()) === 0, await words(p, "#hint"));
    await p.evaluate(() => (window as unknown as { look: () => void }).look()); await p.waitForSelector(`${DRAWN}, #bottle.plain`, { timeout: 25_000 }); check("and it is there when somebody does", (await p.locator(DRAWN).count()) === 1, await words(p, "#hint")); await shut(p);
  },
  async "a computer that is too slow"() {
    // the graphics chip says a second later than it could that a picture is there
    const p = await open("1280x800", { quiet: true, ready: "#bottle.plain", before: (x) => x.addInitScript(() => { const g = WebGL2RenderingContext.prototype, old = g.getSyncParameter, asked = new WeakMap<WebGLSync, number>(); g.getSyncParameter = function (sync, what) { if (!asked.has(sync)) asked.set(sync, performance.now()); return performance.now() - asked.get(sync)! < 1000 ? this.UNSIGNALED : old.call(this, sync, what); }; }) });
    const hint = await words(p, "#hint"); check("the page says that it is the speed, and lets you try again", /too much for this computer right now.*Try again$/.test(hint) && !/can’t draw/.test(hint) && (await seen(p, ".still")), hint); await shut(p);
  },
  async "the code of the page doesn't come"() {
    for (const size of ["1280x800", "390x844"]) {
      const p = await open(size, { quiet: true, ready: ".still", before: (x) => x.route(/assets\/index.*\.js/, (r) => r.abort()) }), hint = await words(p, "#hint");
      check(`without its code the page has a picture and a reason at ${size}`, (await seen(p, ".still")) && /^The code of this page didn’t start.*Try again$/.test(hint) && !(await seen(p, "#wait")), hint); check(`and all its amounts at ${size}`, (await seen(p, "#list .total b")) && (await words(p, "#list .total b")) === "$122.29"); await shut(p);
    }
    const p = await open("1280x800", { search: "?country=CHN", quiet: true, ready: ".still", before: (x) => x.route(/assets\/index.*\.js/, (r) => r.abort()) }); check("and with a link it says that the amounts aren't for that pair", /not for the one in this link/.test(await words(p, "#hint")), await words(p, "#hint")); await shut(p);
  },
  async "the style sheet doesn't come"() {
    const p = await open("1280x800", { quiet: true, ready: "#bottle.plain", before: (x) => x.route(/assets\/.*\.css/, (r) => r.abort()) });
    check("without its style sheet the page can still be read", (await seen(p, "#title")) && (await seen(p, "#list .total b")) && (await box(p, "#list")).height > 100 && (await p.evaluate(() => scrollY)) === 0 && (await p.evaluate(() => { const r = document.querySelector("#title")!.getBoundingClientRect(); return document.elementFromPoint(r.left + 20, r.top + r.height / 2)?.closest("h1") !== null; }))); await shut(p);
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
      check(`without scripts the page still says everything at ${size}`, [html.list(m), html.first(m), html.blocks(m, html.likely(m)), html.asks(m), html.who(m), html.payers(m), html.source("factory", m), html.source("shopper", m), "All twelve studies", "All ten studies", "All 30 shoes"].every((part) => text.includes(plainly(part)))); check(`and shows the shoe at ${size}`, await seen(p, ".still")); await shut(p);
    }
  },
};
// Nothing may lie on something else, or stick out of the window, whatever the window and the choice.
const LONG = ["", "?country=CHN&tariff=own&own=200&upper=leather", "?upper=plastic&price=250", "?price=1000&country=KHM&tariff=2025-10&shopper=0&factory=0", "?country=CHN&tariff=proposed&upper=plastic&band=0&factory=36", "?country=IDN&tariff=2024&price=40", "?price=40&country=IND&use=casual&tariff=own&own=0"];
for (const size of ["320x640", "390x844", "600x960", "768x1024", "820x1180", "900x700", "1024x768", "1280x650", "1440x900", "1920x1080"]) VISITS[`every part has its place at ${size}`] = async () => {
  const p = await open(size), wide = Number(size.split("x")[0]);
  for (const s of LONG) {
    if (s) { await p.goto(site.url + s); await p.waitForSelector(`${DRAWN}, #bottle.plain`, { timeout: 25_000 }); await p.waitForTimeout(350); }
    const at = `at ${size}${s}`, bad = await p.evaluate((wide) => { // a phone zooms out when something is too wide, and then its innerWidth grows too
      const rect = (e: Element) => e.getBoundingClientRect(), out: string[] = [], shown = (q: string) => [...document.querySelectorAll(q)].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.textContent!.trim());
      const across = document.documentElement.scrollWidth - wide; if (across > 0) out.push(`the page is ${across} px too wide`);
      const name = (e: Element) => `${e.id || e.getAttribute("class") || e.tagName} "${e.textContent!.trim().slice(0, 24)}"`;
      // on the first screen, and in each chart: the parts with words, against each other
      const apart = (parts: Element[], most = 3) => parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => { if (a.contains(b) || b.contains(a)) return; const r = rect(a), s = rect(b), x = Math.min(r.right, s.right) - Math.max(r.left, s.left), y = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top); if (x > 1 && y > most) out.push(`${name(a)} lies on ${name(b)} by ${Math.round(x)} x ${Math.round(y)} px`); }));
      apart(shown("#short, #list .about, #list .row, #list .was, #list .over, #by, #changed, #hint, #base, #rate b, #rate small, #scale span:not(.off)"));
      apart(shown("#choices dt, #choices dd, #straight-title, #straight .lead, #straight .changed, #glass, #open"));
      for (const chart of document.querySelectorAll(".chart")) apart([...chart.querySelectorAll("figcaption, .key, .axis *, .marks *, li > span, li > b")].filter((e) => e.textContent!.trim() && !e.children.length && e.checkVisibility()), 4);
      for (const e of shown("#title span, #short, #list *, #by, .changed, .note, #base, #scale span:not(.off), #payers li, .knob span, .set button, .found, #open summary *, #choices *, .all li, .chart *, .big, .verdict, h2, h3")) { const r = rect(e); if (r.right > wide + 1 || r.left < -1) out.push(`${name(e)} sticks out: ${Math.round(r.left)} to ${Math.round(r.right)}`); }
      // in every row: the name and its amount
      for (const e of document.querySelectorAll("#list .row, #open summary")) { const n = e.querySelector(".name")!, b = e.querySelector("b")!, r = document.createRange(); r.selectNodeContents(n); if (r.getBoundingClientRect().right > rect(b).left + 0.5 && rect(b).top < r.getBoundingClientRect().bottom && !n.querySelector("small")) out.push(`the name runs into the amount: ${n.textContent}`); }
      const small = document.querySelector("#list .materials small")!, letters = (e: Element) => { const words = document.createRange(); words.selectNodeContents(e); return words.getBoundingClientRect(); };
      { const r = letters(small), b = letters(document.querySelector("#list .materials b")!), next = letters(document.querySelector("#list .row.workers .name")!); if ((r.right > b.left && r.top < b.bottom - 3) || (r.bottom > next.top + 4 && next.top > r.top)) out.push(`the line under the material has no room: ${small.textContent}`); }
      return out;
    }, wide);
    check(`${at}: nothing overlaps or sticks out`, bad.length === 0, bad.slice(0, 5));
  }
  if (wide >= 880 && Number(size.split("x")[1]) < wide) {
    const room = await p.evaluate(() => { const e = document.querySelector("#base")!, line = parseFloat(getComputedStyle(e).lineHeight), foot = document.querySelector("#changed")!.textContent ? "#changed" : "#hint"; return document.querySelector(foot)!.getBoundingClientRect().top - e.getBoundingClientRect().top - 7 * line; });
    check(`at ${size} there is room for seven lines under the rail`, room >= 0, `${room.toFixed(1)} px`); // Safari breaks the lines elsewhere
    const by = await box(p, "#by"), high = Number(size.split("x")[1]); check(`the first screen fits into ${size}`, by.y + by.height <= high, by);
  }
  await shut(p);
};

// ---------- a few at a time, because each of them draws ----------
const only = process.argv[2] ? new RegExp(process.argv[2]) : null, names = Object.keys(VISITS).filter((name) => !only || only.test(name)), from = performance.now();
if (!names.length) { console.error(`No visit has “${process.argv[2]}” in its name. There are:\n  ${Object.keys(VISITS).join("\n  ")}`); process.exit(1); }
const go = async (name: string): Promise<Visit> => { const mine: Visit = { done: 0, wrong: [] }; await visit.run(mine, () => VISITS[name]!().catch((why: Error) => check(name, false, `stopped early. ${why.message.split("\n").slice(0, 3).join(" ")}`))); return mine; };
const results = new Map<string, Visit>(), list = [...names];
await Promise.all(Array.from({ length: 3 }, async () => { for (let next; (next = list.shift()); ) results.set(next, await go(next)); }));
// What failed is done once more, alone. A busy computer can be too slow for a check that waits for something to happen, but a real mistake fails twice.
const again = names.filter((name) => results.get(name)!.wrong.length);
for (const name of again) { const first = results.get(name)!, second = await go(name); results.set(name, second); if (!second.wrong.length) console.log(`Passed only the second time: ${name}. The first time: ${first.wrong.slice(0, 3).join("; ")}`); }
await Promise.all([chrome.close(), flat.close(), site.close()]);
const all = [...results.values()], done = all.reduce((n, v) => n + v.done, 0), wrong = all.flatMap((v) => v.wrong);
console.log(wrong.length ? `${wrong.length} of ${done} checks failed:\n  ${wrong.join("\n  ")}` : `All ${done} checks in ${names.length} visits passed`, `(${Math.round((performance.now() - from) / 1000)} s)`);
process.exit(wrong.length ? 1 : 0);
