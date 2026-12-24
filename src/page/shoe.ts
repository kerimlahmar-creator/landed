// The first screen: the glass shoe behind its lines, the list beside it, and the hands that turn it and pull the tariff.
import { makeBottle, type Bottle } from "../glass/bottle.js";
import { LINES } from "../glass/dyes.ts";
import { BOXES, usd } from "./boxes.ts";
import { drag, keys, sideways } from "./hands.ts";
import { first, MISSING, rate, round, SPILLED } from "./html.ts";
import { money } from "./money.ts";
import { patch } from "./patch.ts";
import { fitPicks, nearest } from "./pick.ts";
import { LIMITS, type Store } from "./state.ts";
import { resting, restless, settle, speed, step, type Motion } from "./swing.ts";

const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector<T>(q)!;
const say = (e: Element, text: string) => { if (e.textContent !== text) e.textContent = text; };
const px = (v: number) => v.toFixed(1);
const soft = (v: number, most: number) => most * Math.tanh(v / most);
const RED = BOXES.findIndex((b) => b.id === "tariff"), TONGUE = 37; // mm from the middle of the shoe to the tip of its tongue
const SAMPLES = 72; // pictures that are laid over each other once nothing moves
const AROUND = 2 * Math.PI;

export async function startShoe(store: Store): Promise<void> {
  const main = $("#bottle"), canvas = $<HTMLCanvasElement>("#bottle canvas"), svg = $<SVGSVGElement>("#lines"), title = $("h1"), second = title.children[1] as HTMLElement, turn = $("#turn"), pull = $("#pull"), list = $("#list"), slide = $<HTMLInputElement>("#slide"), above = $("#short"), hint = $("#hint"), base = $("#base");
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), upright = matchMedia("(max-width: 1000px), (max-aspect-ratio: 1/1)");
  const rows = BOXES.map((b) => $(`#list .${b.id}`)), amounts = rows.map((r) => r.querySelector("b")!), total = $("#list .total"), over = $("#list .over");
  const goal = () => money(store.now).layers.map((l) => l.cents), brim = () => store.now.price * 100;
  const m: Motion = resting(goal());
  let bottle: Bottle | null = null;

  // ---------- amounts and lines ----------
  const line = (color: string) => { const g = document.createElementNS(svg.namespaceURI, "g"); g.innerHTML = `<path stroke="${color}"/><circle r="2.6" fill="${color}"/>`; svg.append(g); return g.children as unknown as [SVGPathElement, SVGCircleElement]; };
  const lines = LINES.map(line), water = line("#6f7d85"), [track, pulled, tether] = ["#a9b3b8", LINES[RED]!, LINES[RED]!].map((color) => { const [path, dot] = line(color); dot.remove(); return path; }) as [SVGPathElement, SVGPathElement, SVGPathElement]; pulled.setAttribute("stroke-width", "3");
  const mark = ([path, dot]: [SVGPathElement, SVGCircleElement], x: number, y: number, d: string) => { path.setAttribute("d", `M${px(x)} ${px(y)}${d}`); dot.setAttribute("cx", px(x)); dot.setAttribute("cy", px(y)); };
  const rail = { x: 0, low: 0, long: 190 }; // where the red knob goes up and down
  let box = { w: 0, h: 0 }, at = { near: 0, room: 0, knob: 0, left: 0, right: 0, title: 0, over: 0, rows: rows.map(() => 0), ends: rows.map(() => 0) };

  /** The amounts are right at once. The liquid takes a moment to follow. */
  function tellAmounts(): void {
    const cents = m.goal, sum = cents.reduce((a, b) => a + b, 0), more = sum - brim();
    amounts.forEach((e, i) => say(e, usd(cents[i]!)));
    say(total.lastElementChild!, usd(sum)); say(over.firstElementChild!, more < 0 ? MISSING : SPILLED); say(over.lastElementChild!, usd(Math.abs(more)));
  }
  function measure(): void {
    const em = parseFloat(getComputedStyle(list).fontSize);
    const from = main.getBoundingClientRect(), of = (e: Element) => e.getBoundingClientRect(), middle = (e: Element) => { const r = of(e); return (r.top + r.bottom) / 2 - from.top; };
    box = { w: main.clientWidth, h: main.clientHeight };
    at = { near: of(hint).left - from.left, room: of(list).top - of(above).top - em * 13, knob: em * 4.9, left: of(list).left - from.left, right: of(list).right - from.left, title: of(title).bottom - from.top, over: middle(over), rows: amounts.map(middle), ends: amounts.map((e) => of(e).right - from.left) };
    svg.setAttribute("viewBox", `0 0 ${box.w} ${box.h}`);
  }
  const show = ([path]: [SVGPathElement, SVGCircleElement], yes: boolean) => { (path.parentElement as Element as SVGGElement).style.opacity = yes ? "1" : "0"; return yes; };
  /** From each layer to its row, from the puddle to what ran over, and from the red knob to its layer. A layer that ran over as a whole has no line of its own: it lies in the puddle. */
  function route(b: Bottle): void {
    const { edges } = b.now, tall = upright.matches, middle = (k: number) => (edges[k]! + edges[k + 1]!) / 2;
    const ends = rows.map((_, k) => { const y = middle(k), [X, Z] = b.edge("liquid", y, 1, 0.5), [G] = b.edge("glass", y); return { at: b.spot(X, y + b.lift(X, y, Z), Z), out: b.spot(G, y, Z)[0] }; });
    const out = Math.max(...ends.map((e) => e.out)) + 12, pool = b.pool(), full = Math.max(...edges), last = at.left - 26;
    ends.forEach(({ at: [x, y] }, k) => {
      const row = at.rows[k]!, r = 7; if (!show(lines[k]!, !pool || edges[k]! < full - 0.01)) return;
      if (tall) { const gap = Math.min(5.5, (box.w - 10 - at.right) / 2), lane = box.w - 8 - (7 - k) * Math.max(3.4, gap * 0.8); mark(lines[k]!, x, y, `H${px(lane - r)}Q${px(lane)} ${px(y)} ${px(lane)} ${px(y + r)}V${px(row - r)}Q${px(lane)} ${px(row)} ${px(lane - r)} ${px(row)}H${px(at.ends[k]! + 7)}`); }
      else mark(lines[k]!, x, y, `H${px(out)}L${px(last)} ${px(row)}H${px(at.left - 9)}`);
    });
    if (show(water, !!pool && !tall)) { const [right, deep] = b.spot(pool![0], 0, pool![1]); mark(water, Math.min(right - 12, at.left - 74), Math.min(deep, at.over - 12), `L${px(last)} ${px(at.over)}H${px(at.left - 9)}`); }
    if (tall) return;
    const y = middle(RED), [X, Z] = b.edge("glass", y, -1), [tip, level] = b.spot(X, y + b.lift(X, y, Z), Z), up = rail.low - (nearest(store.now) / LIMITS.own[1]) * rail.long; // where the red layer reaches farthest to the left
    pull.style.transform = `translate(${px(rail.x)}px, ${px(up)}px)`; tether.setAttribute("d", `M${px(rail.x)} ${px(up)}L${px(tip + 5)} ${px(level)}`);
    track.setAttribute("d", `M${px(rail.x - 6)} ${px(rail.low)}h12m-6 0v${px(-rail.long)}`); pulled.setAttribute("d", `M${px(rail.x)} ${px(rail.low)}V${px(up)}`);
  }

  // ---------- the picture ----------
  function pose(b: Bottle): void {
    const c = Math.cos(m.yaw), s = Math.sin(m.yaw), lean = (x: number, z: number): [number, number] => [-x * c + z * s, x * s + z * c];
    b.now.yaw = m.yaw; b.now.tilt = lean(soft(m.surface[0], 0.055), soft(m.surface[1], 0.05)); b.now.sway = lean(soft(m.borders[0], 0.19), soft(m.borders[1], 0.14));
    b.now.ripple = [Math.min(1.1, m.chop), m.clock * 9]; b.now.wave = [Math.min(2.8, m.chop * 1.6), m.clock * 4.4];
    b.fill(m.cents.map((v) => Math.max(0, v) / brim()));
  }
  let count = 0, before = 0, budget = 8e5, slow = 30, since = 0, asked = 0, inView = true, bands = 1, stopped = 0, enough = SAMPLES;
  const ask = () => { if (!asked && bottle && inView) asked = requestAnimationFrame(frame); };
  const wake = () => { count = 0; ask(); };
  function frame(t: number): void {
    asked = 0;
    const b = bottle; if (!b) return; // the graphics chip gave up
    const gap = t - before, dt = Math.min(0.1, before && gap < 250 ? gap / 1000 : 0.016); before = t;
    if (restless(m)) {
      for (let i = 0, n = Math.ceil(dt / 0.004); i < n; i++) step(m, dt / n, calm.matches);
      if (!restless(m)) settle(m);
      pose(b); route(b); b.move(budget, speed(m)); count = stopped = 0;
      // The picture gets coarser when the computer can't keep up, and finer when it can. In steps, because a new size starts without the last picture.
      slow = gap > 200 ? slow : slow * 0.9 + gap * 0.1;
      if (++since > 14 && (slow > 40 || (slow < 21 && budget < 2e6))) { budget = Math.min(2.4e6, Math.max(2e5, budget * (slow > 40 ? 0.7 : 1.3))); since = 0; }
      ask();
    } else if (count < enough) {
      // At rest it comes in bands, as many as it takes to leave the page free to scroll and answer. A slow computer also stops sooner.
      if (!stopped) { stopped = t; enough = SAMPLES; }
      else if (gap > 45) bands = Math.min(60, Math.ceil(bands * 1.4)); else if (gap < 22 && bands > 1) bands--;
      const had = count; count = b.rest(bands); ask();
      if (count === 4 && had === 3) enough = Math.max(24, Math.min(SAMPLES, Math.round(15000 / ((t - stopped) / 3))));
    }
  }

  /** The headline as a mask for the picture, letter for letter where the page has it. The glass bends it. */
  function print(b: Bottle): void {
    const page = Object.assign(document.createElement("canvas"), { width: canvas.width, height: canvas.height }), g = page.getContext("2d", { alpha: false })!, look = getComputedStyle(title), from = main.getBoundingClientRect();
    g.fillStyle = "#000"; g.fillRect(0, 0, page.width, page.height); g.fillStyle = "#fff"; g.scale(canvas.width / box.w, canvas.height / box.h);
    g.font = `${look.fontWeight} ${look.fontSize} ${look.fontFamily}`; g.letterSpacing = look.letterSpacing; g.textBaseline = "alphabetic";
    for (const part of title.children) { const r = part.getBoundingClientRect(), t = g.measureText(part.textContent); g.fillText(part.textContent, r.left - from.left, r.top - from.top + (r.height - t.fontBoundingBoxAscent - t.fontBoundingBoxDescent) / 2 + t.fontBoundingBoxAscent); }
    b.type(page);
  }
  /** Where the headline and the shoe go. It doesn't need the shoe yet, so the headline stands where it belongs from the start. */
  const seat = { scale: 1, x: 0, y: 0 };
  function place(): void {
    say(second, `your ${round(brim())}?`); fitPicks(); tellAmounts();
    second.style.marginLeft = title.style.marginTop = title.style.fontSize = above.style.marginTop = ""; measure();
    const { w, h } = box, tall = upright.matches, v = seat;
    // the tongue of the shoe stands in the gap between "your" and the price
    const gap = () => { const space = document.createRange(), left = main.getBoundingClientRect().left; space.setStart(second.firstChild!, 4); space.setEnd(second.firstChild!, 5); const r = space.getBoundingClientRect(); return (r.left + r.right) / 2 - left; };
    if (tall) { v.scale = (w * (w < 600 ? 1.02 : 0.9)) / 300; v.x = gap() - TONGUE * v.scale; v.y = at.title - w * 0.1 + 89 * v.scale; }
    else {
      const left = Math.max(w * 0.088, at.near + at.knob), right = at.left - w * 0.078, end = at.left - w * 0.018; v.scale = Math.min((right - left) / 304, (h * 0.47) / 141); v.x = right - 152 * v.scale; v.y = h * 0.792 - 52 * v.scale;
      // the headline ends before the list, and on the other side the knob keeps its place on the page
      const price = second.getBoundingClientRect().right - main.getBoundingClientRect().left - gap(), room = end - at.near - at.knob - (152 + TONGUE) * v.scale;
      if (price > room) { title.style.fontSize = `${(parseFloat(getComputedStyle(title).fontSize) * room) / price}px`; measure(); }
      v.x = Math.min(v.x, end - Math.min(price, room) - TONGUE * v.scale);
      // it reaches a third of a letter into the line. If it doesn't, the shoe and the headline meet halfway
      const low = v.y - 86 * v.scale - (at.title - parseFloat(getComputedStyle(title).fontSize) * 0.44); if (low > 0) { v.y -= low * 0.45; title.style.marginTop = `${low * 0.55}px`; above.style.marginTop = `${Math.max(0, Math.min(low * 0.55, at.room))}px`; }
      second.style.marginLeft = `${Math.max(0, v.x + TONGUE * v.scale - gap())}px`;
    }
    main.classList.add("placed");
  }
  function lay(): void {
    place(); const b = bottle; if (!b) return;
    const { w, h } = box, v = Object.assign(b.view, seat);
    b.size(w, h, Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.4e6 / (w * h))));
    b.now.yaw = 0; // the red knob stands clear of the toe, as the shoe stands when nobody holds it
    rail.x = Math.max(at.near + 6, Math.min(...[6, 16, 24].map((low) => { const [X, Z] = b.edge("glass", low, -1); return b.spot(X, low, Z)[0]; })) - at.knob);
    rail.low = b.spot(b.edge("glass", 24, -1)[0], 24, 0)[1]; rail.long = Math.min(190, h * 0.25);
    base.style.transform = `translate(${px(rail.x)}px, ${px(rail.low + 24)}px)`;
    Object.assign(turn.style, { left: `${v.x - 158 * v.scale}px`, top: `${v.y - 96 * v.scale}px`, width: `${316 * v.scale}px`, height: `${168 * v.scale}px` });
    print(b); pose(b); route(b); b.move(budget); wake();
  }

  // ---------- choices ----------
  const own = (v: number) => store.set({ day: "own", own: Math.round(Math.min(LIMITS.own[1], Math.max(LIMITS.own[0], v))) });
  function tell(): void {
    const m = money(store.now), extra = nearest(store.now), all = rate(m, extra), words = `${m.percent}% of what the factory is paid. The list price is ${usd(m.list)}`;
    patch(above, first(m)); say($("#rate"), `${m.percent}%`); patch($("#share"), all); base.innerHTML = all.replace(/^<b>.*?<\/b> /, "");
    slide.value = String(extra); slide.style.setProperty("--at", `${extra / 2}%`); slide.ariaValueText = words; pull.ariaValueNow = String(extra); pull.ariaValueText = words;
  }
  store.listen((now, old) => {
    m.goal = goal(); tell(); tellAmounts();
    if (!bottle) { m.cents = [...m.goal]; say(second, `your ${round(brim())}?`); return; }
    if (calm.matches || now.price !== old.price) m.cents = [...m.goal];
    if (now.price !== old.price) lay(); else if (calm.matches) { pose(bottle); route(bottle); }
    wake();
  });
  slide.addEventListener("input", () => own(+slide.value));
  const along = () => { const r = slide.getBoundingClientRect(); return { from: r.left + 13, long: r.width - 26 }; }; // the way of the knob's middle
  sideways(slide.parentElement!, () => along().from + (nearest(store.now) / LIMITS.own[1]) * along().long, (x) => own(((x - along().from) / along().long) * LIMITS.own[1]));
  drag(pull, (down) => { const from = nearest(store.now); return (e) => e && own(from + ((down.clientY - e.clientY) / rail.long) * LIMITS.own[1]); });
  keys(pull, LIMITS.own, () => nearest(store.now), own);
  /** The shoe swings back when nobody holds it, the nearest way around. So its lines never stay in a knot. */
  const home = () => Math.round(m.yaw / AROUND) * AROUND;
  let back: ReturnType<typeof setTimeout>, held = false, shaken = () => {};
  drag(turn, (down) => {
    const from = m.want, per = 2.6 / (300 * seat.scale); clearTimeout(back); held = false;
    return (e) => { if (e) { m.want = from + (e.clientX - down.clientX) * per; held ||= Math.abs(e.clientX - down.clientX) > 5; } else m.want = home(); if (held) shaken(); wake(); };
  });
  turn.addEventListener("click", () => {
    if (held) { held = false; return; } // it was turned by hand
    clearTimeout(back); m.want = home() + 1.1; wake(); shaken(); back = setTimeout(() => { m.want = home(); wake(); }, 260);
  });

  // ---------- start ----------
  tell(); tellAmounts();
  /** A browser that can't draw the shoe still has the list, and the slider of the phone in place of the knob. */
  const plain = () => {
    if (main.classList.contains("plain")) return;
    bottle = null; main.classList.remove("drawn"); main.classList.add("plain", "placed"); second.style.marginLeft = title.style.marginTop = title.style.fontSize = above.style.marginTop = ""; fitPicks();
    title.insertAdjacentHTML("afterend", $("#bottle noscript").textContent); say(hint, "This browser can’t draw the glass shoe, so this is a picture of how it starts. The amounts are right.");
  };
  canvas.addEventListener("webglcontextlost", plain);
  await document.fonts.load('700 100px "Funnel Display Variable"', title.textContent);
  place();
  try { bottle = await makeBottle(canvas, { small: matchMedia("(max-width: 700px)").matches });
    // Small pictures first, to see how fast this computer is. If they take ages, the big ones would hold up the whole page.
    // A busy moment isn't a slow computer, and the very first picture takes longer everywhere, so there are a few tries.
    const { w, h } = box, few = 1e5, from = performance.now(); let took = 0; Object.assign(bottle.view, seat); pose(bottle);
    for (const [pixels, longest] of [[1e4, 300], [few, 900]] as const) {
      bottle.size(w, h, Math.sqrt(pixels / (w * h)));
      for (let tries = 1; (took = await bottle.time()) > longest; tries++) if (tries > 5 || performance.now() - from > 5000) { bottle.drop(); throw new Error(`Too slow for the glass shoe: ${Math.round(took)} ms for a small picture.`); }
    }
    budget = Math.max(2e5, Math.min(8e5, (few * 30) / took)); bands = Math.max(1, Math.min(60, Math.round((took * w * h * Math.min(devicePixelRatio || 1, 2) ** 2) / few / 35)));
  }
  catch (why) { plain(); console.warn(why); return; }
  // each hint goes once it has been followed. By then the puddle may need the room
  const [shake, raise] = ["Turn the shoe to shake it up. ", "Move the red knob to raise the tariff."].map((textContent) => Object.assign(document.createElement("span"), { textContent })) as [HTMLElement, HTMLElement];
  hint.replaceChildren(shake, raise);
  const done = (e: HTMLElement) => { e.className = "done"; setTimeout(() => e.remove(), 400); };
  shaken = () => done(shake); store.listen((now) => { if (now.day === "own") done(raise); });
  main.classList.add("drawn"); lay();
  let later: ReturnType<typeof setTimeout>;
  new ResizeObserver(() => { if (main.clientWidth && (main.clientWidth !== box.w || main.clientHeight !== box.h)) { clearTimeout(later); later = setTimeout(lay, 60); } }).observe(main);
  upright.addEventListener("change", lay);
  new IntersectionObserver(([e]) => { inView = e!.isIntersecting; before = 0; ask(); }).observe(main); // nothing is drawn that nobody sees
}
