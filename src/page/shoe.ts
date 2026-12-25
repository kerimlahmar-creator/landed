// The first screen: the glass shoe behind its lines, the list beside it, and the hands that turn it and pull the tariff.
import { makeBottle, type Bottle } from "../glass/bottle.js";
import { LINES } from "../glass/dyes.ts";
import { BOXES, usd } from "./boxes.ts";
import { drag, keys, sideways } from "./hands.ts";
import { along, builds, first, over, points, pulled as whose, rail, rate, round, tag, was } from "./html.ts";
import { money } from "./money.ts";
import { patch } from "./patch.ts";
import { fitPicks, standing } from "./pick.ts";
import { DAYS, fit, LIMITS, NARROW, type Store } from "./state.ts";
import { resting, restless, settle, speed, step, type Motion } from "./swing.ts";

const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector<T>(q)!;
const say = (e: Element, text: string) => { if (e.textContent !== text) e.textContent = text; };
const soon = (ms: number) => new Promise((r) => setTimeout(r, ms));
const px = (v: number) => v.toFixed(1);
const soft = (v: number, most: number) => most * Math.tanh(v / most);
const RED = BOXES.findIndex((b) => b.id === "tariff"), TONGUE = 37; // mm from the middle of the shoe to the tip of its tongue
const SAMPLES = 72; // pictures that are laid over each other once nothing moves
const AROUND = 2 * Math.PI;

/** Waits until somebody looks at the page. waited: whether it had to. left(): whether they have gone away since. */
async function seen(): Promise<{ waited: boolean; left: () => boolean }> {
  const waited = document.hidden;
  while (document.hidden) await new Promise((r) => document.addEventListener("visibilitychange", r, { once: true }));
  let gone = false; document.addEventListener("visibilitychange", () => { gone = true; }, { once: true });
  return { waited, left: () => gone };
}

export async function startShoe(store: Store): Promise<void> {
  const main = $("#bottle"), canvas = $<HTMLCanvasElement>("#bottle canvas"), svg = $<SVGSVGElement>("#lines"), title = $("h1"), second = title.children[1] as HTMLElement, turn = $("#turn"), pull = $("#pull"), list = $("#list"), slide = $<HTMLInputElement>("#slide"), way = $("#list .way"), above = $("#short"), hint = $("#hint"), base = $("#base"), scale = $("#scale"), wait = $("#wait");
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), upright = matchMedia(NARROW);
  const rows = BOXES.map((b) => $(`#list .${b.id}`)), amounts = rows.map((r) => r.querySelector("b")!), total = $("#list .total b"), pay = $("#list .pay b"), spilled = $("#list .over");
  const goal = () => money(store.now).layers.map((l) => l.cents), brim = () => store.now.price * 100;
  const m: Motion = resting(goal());
  let bottle: Bottle | null = null;

  // ---------- amounts and lines ----------
  const line = (color: string) => { const g = document.createElementNS(svg.namespaceURI, "g"); g.innerHTML = `<path stroke="${color}"/><circle r="2.6" fill="${color}"/>`; svg.append(g); return g.children as unknown as [SVGPathElement, SVGCircleElement]; };
  const lines = LINES.map(line), water = line("#6f7d85"), [track, pulled, tether] = ["#a9b3b8", LINES[RED]!, LINES[RED]!].map((color) => { const [path, dot] = line(color); dot.remove(); return path; }) as [SVGPathElement, SVGPathElement, SVGPathElement]; pulled.setAttribute("stroke-width", "3");
  const mark = ([path, dot]: [SVGPathElement, SVGCircleElement], x: number, y: number, d: string) => { path.setAttribute("d", `M${px(x)} ${px(y)}${d}`); dot.setAttribute("cx", px(x)); dot.setAttribute("cy", px(y)); };
  const post = { x: 0, low: 0, long: 190 }; // where the red knob goes up and down
  let marks = rail(money(store.now)); // what stands on it: the tariffs of the menu, and the rates at its ends
  const names = [...marks.marks, 0, 0].map(() => scale.appendChild(document.createElement("span"))), wide = names.map(() => 0), told = $("#rate"); let letters = 13;
  let box = { w: 0, h: 0 }, at = { near: 0, knob: 0, left: 0, right: 0, title: 0, line: 0, over: 0, foot: 0, rows: rows.map(() => 0), ends: rows.map(() => 0) };

  /** The amounts are right at once. The liquid takes a moment to follow. */
  function tellAmounts(): void {
    const cents = m.goal, sum = usd(cents.reduce((a, b) => a + b, 0));
    amounts.forEach((e, i) => say(e, usd(cents[i]!)));
    say(total, sum); patch($("#tag"), tag(money(store.now))); say(pay, usd(cents.slice(0, -1).reduce((a, b) => a + b, 0))); patch(spilled, over(money(store.now)));
  }
  function measure(): void {
    const em = parseFloat(getComputedStyle(list).fontSize);
    const from = main.getBoundingClientRect(), of = (e: Element) => e.getBoundingClientRect(), middle = (e: Element) => { const r = of(e); return (r.top + r.bottom) / 2 - from.top; };
    box = { w: main.clientWidth, h: main.clientHeight }; letters = parseFloat(getComputedStyle(scale).fontSize);
    at = { near: of($("#by")).left - from.left, knob: em * 6.2, left: of(list).left - from.left, right: of(list).right - from.left, title: of(title).bottom - from.top, line: of(title.children[0]!).bottom - from.top, over: middle(spilled), foot: Math.min(of($("#foot")).top, of($("#by")).top - em * 1.42) - from.top, rows: amounts.map(middle), ends: amounts.map((e) => of(e).right - from.left) };
    svg.setAttribute("viewBox", `0 0 ${box.w} ${box.h}`);
  }
  const show = ([path]: [SVGPathElement, SVGCircleElement], yes: boolean) => { (path.parentElement as Element as SVGGElement).style.opacity = yes ? "1" : "0"; return yes; };
  /** From each layer to its row, from the puddle to what ran over, and from the red knob to its layer. A layer that ran over as a whole has no line of its own: it lies in the puddle. */
  function route(b: Bottle): void {
    // The layers run into each other a little, so the top one, which is clear, is only itself near the surface.
    const { edges, top } = b.now, tall = upright.matches, middle = (k: number) => edges[k]! + (edges[k + 1]! - edges[k]!) * (k === rows.length - 1 ? 0.68 : 0.5);
    // The wall at the heel has a step, and the glass bends what is near it. So a line goes in as far as the liquid does a little above and below.
    const inner = (y: number) => [-3, 0, 3].filter((d) => y + d < top || d <= 0).map((d) => b.edge("liquid", y + d, 1, 0.5)).reduce((a, e) => (e[0] < a[0] ? e : a));
    const ends = rows.map((_, k) => { const y = middle(k), [X, Z] = inner(y), [G] = b.edge("glass", y); return { at: b.spot(X, y + b.lift(X, y, Z), Z), out: b.spot(G, y, Z)[0] }; });
    const out = Math.max(...ends.map((e) => e.out)) + 12, pool = b.pool(), full = Math.max(...edges), last = at.left - 26;
    ends.forEach(({ at: [x, y] }, k) => {
      const row = at.rows[k]!, r = 7; if (!show(lines[k]!, !pool || edges[k]! < full - 0.01)) return;
      if (tall) { const gap = Math.min(5.5, (box.w - 10 - at.right) / 2), lane = box.w - 8 - (7 - k) * Math.max(3.4, gap * 0.8); mark(lines[k]!, x, y, `H${px(lane - r)}Q${px(lane)} ${px(y)} ${px(lane)} ${px(y + r)}V${px(row - r)}Q${px(lane)} ${px(row)} ${px(lane - r)} ${px(row)}H${px(at.ends[k]! + 7)}`); }
      else mark(lines[k]!, x, y, `H${px(out)}L${px(last)} ${px(row)}H${px(at.left - 9)}`);
    });
    if (show(water, !!pool && !tall && !!spilled.textContent)) { const [right, deep] = b.spot(pool![0], 0, pool![1]); mark(water, Math.min(right - 12, at.left - 74), Math.min(deep, at.over - 12), `L${px(last)} ${px(at.over)}H${px(at.left - 9)}`); }
    if (tall) return;
    const y = middle(RED), [X, Z] = b.edge("glass", y, -1), [tip, level] = b.spot(X, y + b.lift(X, y, Z), Z), up = post.low - along(standing(store.now)) * post.long; // where the red layer reaches farthest to the left
    pull.style.transform = `translate(${px(post.x)}px, ${px(up)}px)`; tether.setAttribute("d", `M${px(post.x)} ${px(up)}L${px(tip + 5)} ${px(level)}`);
    track.setAttribute("d", `M${px(post.x)} ${px(post.low)}v${px(-post.long)}${[...marks.marks.map((k) => k.at), 1].map((k) => `M${px(post.x - 5)} ${px(post.low - k * post.long)}h10`).join("")}`); pulled.setAttribute("d", `M${px(post.x)} ${px(post.low)}V${px(up)}`);
    // the names beside the marks. One goes away while the knob, its number or its line is there
    const line = (x: number) => up + ((level - up) * x) / (tip + 5 - post.x);
    const taken = (i: number, y: number) => { const [p, q] = [line(12), line(12 + wide[i]!)]; return marks.marks[i] ? (y > up - 36 && y < up + 16) || (y > Math.min(p, q) - 11 && y < Math.max(p, q) + 11) : Math.abs(y - up) < 34 || (i === marks.marks.length && marks.marks[0]!.at === 0); }; // the tariff of 2024 already says what the low end is
    const ys = names.map((_, i) => post.low - (marks.marks[i] ? marks.marks[i].at * post.long : i === marks.marks.length ? -18 : post.long + 15)), off = ys.map((y, i) => taken(i, y));
    const left = marks.marks.map((_, i) => i).filter((i) => !off[i]).sort((a, b) => ys[a]! - ys[b]!), high = 1.3 * letters;
    for (let n = 0; n < 4; n++) left.slice(1).forEach((i, k) => { const j = left[k]!, short = high - (ys[i]! - ys[j]!); if (short > 0) { ys[j]! -= short / 2; ys[i]! += short / 2; } }); // two rates that are nearly the same: their names make room for each other
    names.forEach((e, i) => { e.style.transform = `translate(${px(marks.marks[i] ? post.x + 12 : post.x - wide[i]! / 2)}px, ${px(ys[i]!)}px) translateY(-50%)`; e.classList.toggle("off", off[i]! || taken(i, ys[i]!)); });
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
  const seat = { scale: 1, x: 0, y: 0, drop: 0 };
  /** The sentences stand beside the headline if the list leaves room for that. In a low window they get smaller until they fit.
   *  What is measured is the longest of them for any tariff, so while the tariff moves they keep their size and their place. */
  let squeezed = "";
  function squeeze(again = true): void {
    const { day, own, ...pair } = store.now, now = JSON.stringify([pair, box.w, box.h, seat.drop, upright.matches]);
    if (!again && now === squeezed) return;
    squeezed = now; above.style.marginTop = above.style.fontSize = "";
    if (upright.matches) return;
    const says = [...DAYS.map((d) => ({ ...store.now, day: d.id, own: 200 })), { ...store.now, day: "own" as const, own: 0 }].map((c) => first(money(c)));
    const top = list.getBoundingClientRect().top, room = () => Math.min(...says.map((text) => { above.innerHTML = text; return top - above.getBoundingClientRect().bottom - 10; }));
    let left = room();
    for (let size = parseFloat(getComputedStyle(above).fontSize); left < 0 && size > 12; left = room()) above.style.fontSize = `${size -= 0.6}px`;
    above.innerHTML = first(money(store.now)); above.style.marginTop = `${Math.max(0, Math.min(seat.drop, left))}px`;
  }
  function place(): void {
    say(second, `your ${round(brim())}?`); fitPicks(); tellAmounts();
    second.style.marginLeft = title.style.marginTop = title.style.fontSize = ""; seat.drop = 0; measure();
    const { w, h } = box, v = seat, size = () => parseFloat(getComputedStyle(title).fontSize);
    // the tongue of the shoe stands in the gap between "your" and the price
    const gap = () => { const space = document.createRange(), left = main.getBoundingClientRect().left; space.setStart(second.firstChild!, 4); space.setEnd(second.firstChild!, 5); const r = space.getBoundingClientRect(); return (r.left + r.right) / 2 - left; };
    const price = second.getBoundingClientRect().right - main.getBoundingClientRect().left - gap();
    const shrink = (by: number) => { if (by < 1) { title.style.fontSize = `${size() * by}px`; measure(); } };
    if (upright.matches) {
      // all of the shoe is in the window, with room for the lines at its right
      const edge = w < 680 ? 6 : at.near, lanes = w < 680 ? 45 : 58; v.scale = (w - edge - lanes) / 304; v.x = edge + 152 * v.scale;
      const tongue = v.x + TONGUE * v.scale; shrink(Math.min((tongue - at.near) / (gap() - at.near), (w - at.near * 0.6 - tongue) / price));
      second.style.marginLeft = `${Math.max(0, tongue - gap())}px`; v.y = at.title - size() * 0.55 + 89 * v.scale;
    } else {
      const left = Math.max(w * 0.088, at.near + at.knob), right = at.left - w * 0.078, end = at.left - w * 0.018; v.scale = Math.min((right - left) / 304, (h * 0.47) / 141); v.x = right - 152 * v.scale; v.y = h * 0.792 - 52 * v.scale;
      // the headline ends before the list, and on the other side the knob keeps its place on the page
      const room = end - at.near - at.knob - (152 + TONGUE) * v.scale; shrink(room / price);
      v.x = Math.min(v.x, end - Math.min(price, room) - TONGUE * v.scale);
      // it reaches a third of a letter into the line. If it doesn't, the shoe and the headline meet halfway
      const low = v.y - 86 * v.scale - (at.title - size() * 0.44); if (low > 0) { v.y -= low * 0.45; seat.drop = low * 0.55; title.style.marginTop = `${seat.drop}px`; }
      second.style.marginLeft = `${Math.max(0, v.x + TONGUE * v.scale - gap())}px`;
    }
    Object.assign(wait.style, { left: `${v.x}px`, top: `${v.y}px` }); squeeze();
    main.classList.add("placed");
  }
  function lay(): void {
    place(); const b = bottle; if (!b) return;
    const { w, h } = box, v = seat; Object.assign(b.view, { scale: v.scale, x: v.x, y: v.y });
    b.size(w, h, Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.4e6 / (w * h))));
    b.now.yaw = 0; // the red knob stands clear of the toe, as the shoe stands when nobody holds it
    post.x = Math.max(at.near + 12, Math.min(...[6, 16, 24].map((low) => { const [X, Z] = b.edge("glass", low, -1); return b.spot(X, low, Z)[0]; })) - at.knob);
    // The rail ends beside the sole. Under it stands a sum of up to seven lines, and under that what was changed, so in a low window it ends higher.
    measure(); post.low = Math.min(b.spot(b.edge("glass", 24, -1)[0], 24, 0)[1], at.foot - 40 - 8.4 * parseFloat(getComputedStyle(base).fontSize)); post.long = Math.max(120, Math.min(280, h * 0.36, post.low - at.line - 26));
    base.style.transform = `translate(${px(post.x)}px, ${px(post.low + 34)}px)`; if (upright.matches) for (const path of [track, pulled, tether]) path.removeAttribute("d");
    Object.assign(turn.style, { left: `${v.x - 158 * v.scale}px`, top: `${v.y - 96 * v.scale}px`, width: `${316 * v.scale}px`, height: `${168 * v.scale}px` });
    print(b); pose(b); route(b); b.move(budget); wake();
  }

  // ---------- choices ----------
  const own = (v: number) => store.set({ day: "own", own: fit("own", v) });
  function tell(): void {
    const m = money(store.now), extra = standing(store.now), words = `${m.percent}% of what the factory is paid. The list price is ${usd(m.list)}`;
    patch(above, first(m)); patch($("#list .was"), was(m)); patch($("#list .materials small"), builds(m)); patch(told, whose(m)); patch($("#share"), rate(m)); patch(base, rate(m));
    slide.value = String(extra); way.style.setProperty("--at", `${(along(extra) * 100).toFixed(2)}%`); slide.ariaValueText = words; pull.ariaValueNow = String(extra); pull.ariaValueText = words;
    marks = rail(m); names.forEach((e, i) => { const k = marks.marks[i]; say(e, k ? `${k.name} ${k.percent}%` : i === marks.marks.length ? marks.low : marks.high); wide[i] = e.offsetWidth; });
    say(way.previousElementSibling!, marks.low); say(way.nextElementSibling!, marks.high);
  }
  store.listen((now, old) => {
    m.goal = goal(); tell(); tellAmounts(); squeeze(false);
    if (!bottle) { m.cents = [...m.goal]; say(second, `your ${round(brim())}?`); return; }
    if (calm.matches || now.price !== old.price) m.cents = [...m.goal];
    if (now.price !== old.price) lay(); else if (calm.matches) { pose(bottle); route(bottle); }
    wake();
  });
  slide.addEventListener("input", () => own(+slide.value));
  const on = (at: number) => own(points(Math.min(1, Math.max(0, at)))), long = () => way.getBoundingClientRect();
  sideways(way, () => long().left + along(standing(store.now)) * long().width, (x) => on((x - long().left) / long().width));
  drag(pull, (down) => { const from = along(standing(store.now)); return (e) => e && on(from + (down.clientY - e.clientY) / post.long); });
  keys(pull, LIMITS.own, () => standing(store.now), own);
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

  // whoever points at a row sees which line is its own
  const point = (e?: Event) => { const row = (e?.target as Element | undefined)?.closest(".row"); lines.forEach(([path], k) => path.setAttribute("stroke-width", row && rows[k] === row ? "3.5" : "1.5")); };
  list.addEventListener("pointerover", point); list.addEventListener("pointerleave", () => point());

  // ---------- start ----------
  tell(); tellAmounts();
  /** Without the shoe there is still the list, and the slider of the phone in place of the knob. The page says why, and never that the browser can't if it only didn't. */
  const WHY = { cannot: "This browser can’t draw the glass shoe", lost: "The glass shoe didn’t load", slow: "The glass shoe is too much for this computer right now", gone: "The graphics chip let go of the glass shoe" };
  const plain = (why: keyof typeof WHY) => {
    if (main.classList.contains("plain")) return;
    bottle = null; canvas.hidden = true; main.classList.remove("drawn"); main.classList.add("plain", "placed"); say(second, `your ${round(brim())}?`); second.style.marginLeft = title.style.marginTop = title.style.fontSize = ""; seat.drop = 0; fitPicks(); squeeze();
    title.insertAdjacentHTML("afterend", $("#bottle noscript").textContent); patch(hint, `${WHY[why]}, so this is a picture of how it starts. The amounts are right.${why === "cannot" ? "" : ' <a href="">Try again</a>'}`);
  };
  canvas.addEventListener("webglcontextlost", () => plain("gone"));
  // The headline waits a moment for its letters, but nothing depends on them: a page without them has a shoe too.
  await Promise.race([document.fonts.load('700 100px "Funnel Display Variable"', title.textContent).catch(() => {}), soon(2500)]);
  if (getComputedStyle(canvas).position !== "absolute") { plain("lost"); return; } // the style sheet didn't come, and without it the picture would push everything away
  place();
  try { bottle = await makeBottle(canvas, { small: matchMedia("(max-width: 700px)").matches });
    // Small pictures first, to see how fast this computer is. If they take ages, the big ones would hold up the whole page.
    // A busy moment isn't a slow computer, and the very first picture takes longer everywhere, so there are a few tries.
    // Browsers slow down a page that nobody looks at, so this waits until somebody does, and starts again if they leave.
    const { w, h } = box, few = 1e5; let took = 0; Object.assign(bottle.view, { scale: seat.scale, x: seat.x, y: seat.y }); pose(bottle);
    for (const [pixels, longest] of [[1e4, 300], [few, 900]] as const) {
      bottle.size(w, h, Math.sqrt(pixels / (w * h)));
      for (let tries = 1, from = 0; ; tries++) {
        const looks = await seen(); if (looks.waited || !from) { tries = 1; from = performance.now(); }
        took = await bottle.time();
        if (looks.left()) { from = 0; continue; }
        if (took <= longest) break;
        if (tries > 5 || performance.now() - from > 5000) { bottle.drop(); throw Object.assign(new Error(`Too slow for the glass shoe: ${Math.round(took)} ms for a small picture.`), { why: "slow" }); }
      }
    }
    budget = Math.max(2e5, Math.min(8e5, (few * 30) / took)); bands = Math.max(1, Math.min(60, Math.round((took * w * h * Math.min(devicePixelRatio || 1, 2) ** 2) / few / 35)));
  }
  catch (error) { plain((error as { why?: keyof typeof WHY }).why ?? "cannot"); console.warn(error); return; }
  // each hint goes once it has been followed. By then the puddle may need the room
  const [shake, raise] = ["Turn the shoe to shake it up. ", "Move the red knob to raise the tariff."].map((textContent) => Object.assign(document.createElement("span"), { textContent })) as [HTMLElement, HTMLElement];
  hint.replaceChildren(shake, raise);
  const done = (e: HTMLElement) => { e.className = "done"; setTimeout(() => e.remove(), 400); };
  shaken = () => done(shake); store.listen((now) => { if (now.day === "own") done(raise); });
  main.classList.add("drawn"); lay(); if (document.fonts.status !== "loaded") void document.fonts.ready.then(lay); // letters that came late
  let later: ReturnType<typeof setTimeout>;
  new ResizeObserver(() => { if (main.clientWidth && (main.clientWidth !== box.w || main.clientHeight !== box.h)) { clearTimeout(later); later = setTimeout(lay, 60); } }).observe(main);
  upright.addEventListener("change", lay);
  new IntersectionObserver(([e]) => { inView = e!.isIntersecting; before = 0; ask(); }).observe(main); // nothing is drawn that nobody sees
}
