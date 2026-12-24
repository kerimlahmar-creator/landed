// The camera: films a web page with a clock that it moves by hand, so a film is smooth however slow the computer is.
// The picture is the real site in a frame, so a film can't show anything that the site doesn't. The scenes are in video.mjs.
// Needs ffmpeg and Google Chrome.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { chromium } from "playwright-core";

const FPS = 60;

/**
 * Something moves to these numbers. A function finds them in the page when its turn comes.
 * @typedef {{ at: number, takes?: number, even?: boolean, to: number[] | ((site: import("playwright-core").Frame) => Promise<number[]>) }} Step
 *
 * @typedef {object} Scene
 * @property {string} name
 * @property {string} page       from the address, "" for the front page
 * @property {number} seconds
 * @property {[number, number]} window   the size of window that the site thinks it is in. A smaller one makes everything larger
 * @property {Step[]} view       which part of that window fills the picture: left edge, top edge, width
 * @property {Step[]} [scroll]   how far down the page is
 * @property {Step[]} [pointer]  where the pointer is in the window
 * @property {[number, number][]} [press]  when its button is down
 * @property {[number, (site: import("playwright-core").Frame) => Promise<unknown>][]} [does]  what else happens, and when
 * @property {[number, string][]} [words]  a line over the picture. Leave it out if a voice says the same
 * @property {string} [wait]     what has to be on the page before filming, "h1" if left out
 */

/** Scrolls until this text is `above` pixels from the top of the window. */
export const words = (text, above) => async (site) => [
  await site.getByText(text).first().evaluate((e, a) => e.getBoundingClientRect().top + scrollY - a, above),
];
/** The middle of something on the page. */
export const middle = (selector) => async (site) =>
  site.locator(selector).first().evaluate((e) => {
    const { x, y, width, height } = e.getBoundingClientRect();
    return [x + width / 2, y + height / 2];
  });

/** Runs in the site before its own scripts. The clock is the real one until `hold`, and after that only `tick` moves it. */
function clock() {
  if (top === window) return;
  const wait = setTimeout.bind(window);
  const frame = requestAnimationFrame.bind(window);
  const real = performance.now.bind(performance);
  const began = Date.now() - real();
  let now = real();
  let held = false;
  let id = 0;
  const frames = new Map();
  const waits = new Map();
  const move = (to) => {
    now = to;
    for (const [key, { at, run }] of [...waits].sort((a, b) => a[1].at - b[1].at)) if (at <= now && waits.delete(key)) run();
    const due = [...frames.values()];
    frames.clear();
    for (const draw of due) draw(now);
  };
  const live = () => {
    if (held) return;
    move(real());
    frame(live);
  };
  frame(live);
  performance.now = () => (held ? now : real());
  Date.now = () => Math.round(began + performance.now());
  window.requestAnimationFrame = (draw) => (frames.set(++id, draw), id);
  window.cancelAnimationFrame = (key) => void frames.delete(key);
  window.setTimeout = (run, ms = 0, ...a) => (waits.set(++id, { at: performance.now() + ms, run: () => run(...a) }), id);
  window.setInterval = (run, ms = 0, ...a) => {
    const key = ++id;
    const again = (at) => waits.set(key, { at, run: () => (again(at + Math.max(1, ms)), run(...a)) });
    again(performance.now() + Math.max(1, ms));
    return key;
  };
  window.clearTimeout = window.clearInterval = (key) => void waits.delete(Number(key));
  // Sharp enough for a close view.
  Object.defineProperty(window, "devicePixelRatio", { get: () => 2 });
  // What the film leaves out of the picture is still in the site's window, so whatever waits to be seen has to go on.
  window.IntersectionObserver = class extends IntersectionObserver {
    constructor(tell, how) {
      super(tell, { ...how, root: document });
    }
  };
  let files = 0;
  const load = fetch.bind(window);
  window.fetch = async (...ask) => {
    files++;
    try {
      return await load(...ask);
    } finally {
      files--;
    }
  };
  const ages = new WeakMap();
  const turn = () => new Promise((done) => wait(done, 0));
  window.film = {
    // If the site works something out in a Worker, set this from the outside so that the camera waits for the answer.
    busy: () => false,
    hold() {
      now = real();
      held = true;
    },
    async tick(ms) {
      move(now + ms);
      do await turn();
      while (files > 0 || window.film.busy());
      await turn();
      for (const a of document.getAnimations()) {
        const age = ages.has(a) ? ages.get(a) + ms : 0;
        ages.set(a, age);
        if (age >= Number(a.effect?.getComputedTiming().endTime)) a.finish();
        else {
          a.pause();
          a.currentTime = age;
        }
      }
    },
  };
}

/** The page that the camera looks at: the site in a frame, the pointer, and the words if there are any. */
const stage = ({ page, window: [width, height], words }, [across, down], band, style) => `<!doctype html><meta charset="utf-8"><style>
* { margin: 0; box-sizing: border-box; }
body { width: ${across}px; height: ${down}px; overflow: hidden; background: #fff; color: #111; font: 700 ${Math.round(across / 31)}px/1.1 system-ui; }
#words { height: ${band}px; padding: 0 ${Math.round(across / 27)}px; display: flex; align-items: center; }
#view { position: absolute; inset: ${words ? band : 0}px 0 0; overflow: hidden; }
${style}
iframe { width: ${width}px; height: ${height}px; border: 0; transform-origin: 0 0; }
svg { position: absolute; left: 0; top: 0; width: ${Math.round(across / 56)}px; transform-origin: 0 0; pointer-events: none; }
</style>
${words ? '<div id="words"></div>' : ""}
<div id="view"><iframe name="site" src="../${page}"></iframe>
<svg viewBox="-1 -1 15 23"><path d="M0 0V17l4.1-3.6 2.6 6.1 2.9-1.2L7 12.300h5.600z" fill="#111" stroke="#fff" stroke-width="1.300" stroke-linejoin="round"/></svg></div>`;

/** Slow at both ends. */
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/** Where something is at a moment, after all the steps that have begun. */
async function along(steps, t, site) {
  let now = [];
  for (const step of steps) {
    if (step.at > t) break;
    if (typeof step.to === "function") step.to = await step.to(site);
    const part = step.takes ? Math.min(1, (t - step.at) / step.takes) : 1;
    const k = step.even ? part : ease(part);
    now = step.to.map((x, n) => (now[n] ?? x) + (x - (now[n] ?? x)) * k);
  }
  return now;
}

async function film(browser, scene, { address, every, crf, style, size: [across, down] }, folder) {
  const band = Math.round(down * 0.18);
  const context = await browser.newContext({ viewport: { width: across, height: down } });
  await context.addInitScript(clock);
  const page = await context.newPage();
  await page.route("**/camera-stage/", (route) => route.fulfill({ contentType: "text/html", body: stage(scene, [across, down], band, style) }));
  await page.goto(`${address}camera-stage/`, { waitUntil: "networkidle" });
  const site = page.frame("site");
  await site.locator(scene.wait ?? "h1").first().waitFor();
  await site.evaluate(() => document.fonts.ready.then(() => {}));
  await page.waitForTimeout(1500);
  await site.evaluate(() => window.film.hold());

  const file = join(folder, `${scene.name}.mp4`);
  const color = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"];
  const tape = spawn(
    "ffmpeg",
    ["-v", "error", "-y", "-f", "image2pipe", "-framerate", `${FPS / every}`, "-c:v", "png", "-i", "-"]
      .concat(["-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", ...color])
      .concat(["-c:v", "libx264", "-preset", "slow", "-crf", `${crf}`, "-tune", "animation", file]),
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  const camera = await context.newCDPSession(page);
  const acts = [...(scene.does ?? [])];
  const above = scene.words ? band : 0;
  let pressed = false;
  let hand = [];
  for (let n = 0; n < scene.seconds * FPS; n++) {
    const t = n / FPS;
    while (acts[0] && acts[0][0] <= t) await acts.shift()[1](site);
    if (scene.scroll) await site.evaluate((y) => scrollTo(0, y), (await along(scene.scroll, t, site))[0]);
    const [x, y, w] = await along(scene.view, t, site);
    const scale = across / w;
    await page.evaluate((to) => (document.querySelector("iframe").style.transform = to), `scale(${scale}) translate(${-x}px, ${-y}px)`);
    if (scene.pointer) {
      const [px, py] = await along(scene.pointer, t, site);
      const next = [(px - x) * scale, (py - y) * scale];
      if (next.join() !== hand.join()) await page.mouse.move(next[0], above + next[1]);
      hand = next;
      const press = scene.press?.some(([a, b]) => a <= t && t < b) ?? false;
      if (press !== pressed) await (press ? page.mouse.down() : page.mouse.up());
      pressed = press;
    }
    await site.evaluate((ms) => window.film.tick(ms), 1000 / FPS);
    if (n % every) continue;
    await page.evaluate(
      ({ text, hand: [hx, hy], small }) => {
        const says = document.querySelector("#words");
        if (says && says.textContent !== text) says.textContent = text;
        const arrow = document.querySelector("svg");
        arrow.style.display = hx === undefined ? "none" : "";
        arrow.style.transform = `translate(${hx}px, ${hy}px) scale(${small ? 0.88 : 1})`;
      },
      { text: scene.words?.findLast(([at]) => at <= t)?.[1] ?? "", hand, small: pressed },
    );
    const { data } = await camera.send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true });
    if (!tape.stdin.write(Buffer.from(data, "base64"))) await once(tape.stdin, "drain");
  }
  tape.stdin.end();
  const [code] = await once(tape, "close");
  if (code) throw new Error(`ffmpeg stopped while filming ${scene.name}.`);
  await context.close();
  return file;
}

/**
 * Films every scene and joins them. `every` is how many sixtieths of a second lie between two pictures, and a lower
 * `crf` makes a sharper, larger file. `style` is CSS for the page around the site.
 * @param {{ address: string, scenes: Scene[], to: string, voice?: string, style?: string, every?: number, crf?: number, size?: [number, number], atOnce?: number }} what
 */
export async function shoot({ address, scenes, to, voice, style = "", every = 1, crf = 21, size = [1920, 1080], atOnce = 3 }) {
  if (new Set(scenes.map((s) => s.name)).size < scenes.length) throw new Error("Two scenes have the same name.");
  if (!(await fetch(address).catch(() => undefined))?.ok) throw new Error(`Nothing answers at ${address}. Build the site and serve it first.`);
  const folder = mkdtempSync(join(tmpdir(), "film-"));
  try {
    const queue = [...scenes].sort((a, b) => b.seconds - a.seconds);
    await Promise.all(
      Array.from({ length: Math.min(atOnce, scenes.length) }, async () => {
        const browser = await chromium.launch({ channel: "chrome", args: process.platform === "darwin" ? ["--use-angle=metal"] : [] });
        try {
          for (let scene = queue.shift(); scene; scene = queue.shift()) {
            const began = performance.now();
            await film(browser, scene, { address, every, crf, style, size }, folder);
            console.log(`${scene.name}: ${scene.seconds} s of film, ${Math.round((performance.now() - began) / 1000)} s of work`);
          }
        } finally {
          await browser.close();
        }
      }),
    );
    const list = join(folder, "scenes.txt");
    writeFileSync(list, scenes.map((s) => `file '${join(folder, `${s.name}.mp4`)}'`).join("\n"));
    mkdirSync(dirname(resolve(to)), { recursive: true });
    const sound = voice ? ["-i", resolve(voice), "-c:a", "aac", "-b:a", "160k", "-shortest"] : [];
    const join_ = spawn("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, ...sound, "-c:v", "copy", "-movflags", "+faststart", resolve(to)], { stdio: "inherit" });
    const [code] = await once(join_, "close");
    if (code) throw new Error("ffmpeg could not join the scenes.");
    console.log(to);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
