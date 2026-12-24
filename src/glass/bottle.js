// The glass shoe and its light. Everything here is millimetres and seconds; what the layers mean is up to the page.
import { DYES } from "./dyes.ts";
import { COPY, FULL_V, NET_F, NET_V, PHOTO, PRINT, RAYS } from "./shaders.js";

const radical = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const MIDDLE = 149, SUM = 1024, SUM_LOW = 8, SUM_HIGH = 94;

/** shoe.bin: a line of facts, then two grids of distances and a picture of how much sky the table sees. */
async function readShape() {
  let raw, quiet;
  // A slow line may take its time. The page only gives up when nothing at all has come for a while, because one that waits for ever looks broken.
  const stop = new AbortController(), alive = () => { clearTimeout(quiet); quiet = setTimeout(() => stop.abort(new Error("Nothing came for 15 seconds.")), 15000); };
  try {
    alive();
    const packed = await fetch(new URL("./shoe.bin", import.meta.url), { signal: stop.signal });
    if (!packed.ok) throw new Error(`The server says ${packed.status}.`);
    const heard = packed.body.pipeThrough(new TransformStream({ transform(bytes, out) { alive(); out.enqueue(bytes); } }));
    raw = await new Response(heard.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  } catch (why) { throw Object.assign(new Error("The glass shoe didn’t load.", { cause: why }), { why: "lost" }); }
  finally { clearTimeout(quiet); }
  const long = new DataView(raw).getUint32(0, true), facts = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, long)));
  const [nx, ny, nz] = facts.n, count = nx * ny * nz, grid = new Float32Array(count * 2);
  let at = 4 + long;
  for (let part = 0; part < 2; part++) {
    const low = new Uint8Array(raw, at, count), high = new Int8Array(raw, at + count, count);
    for (let r = 0, i = 0; r < ny * nz; r++) for (let x = 0, a = 0, b = 0; x < nx; x++, i++) {
      const step = low[i] + high[i] * 256, v = x === 0 ? step : x === 1 ? step + b : step + 2 * b - a;
      a = b; b = v; grid[i * 2 + part] = v / 64;
    }
    at += count * 2;
  }
  return { facts, grid, sky: new Uint8Array(raw, at, facts.sky.w * facts.sky.h) };
}

export async function makeBottle(canvas, { small = false } = {}) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: true, failIfMajorPerformanceCaveat: true }); // not in software: that takes seconds for each picture
  if (!gl) throw new Error("This browser can’t draw the bottle.");
  const deep = !!gl.getExtension("EXT_color_buffer_float"); if (!deep) gl.getExtension("EXT_color_buffer_half_float");
  gl.getExtension("OES_texture_float_linear");
  const shape = await readShape(), { facts } = shape;

  // ---------- small helpers ----------
  const compile = (vs, fs) => {
    const p = gl.createProgram(), all = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([kind, text]) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.linkProgram(p);
    return { p, all, spots: {} };
  };
  const check = (k) => { if (!gl.getProgramParameter(k.p, gl.LINK_STATUS)) throw new Error(k.all.map((s) => gl.getShaderInfoLog(s)).join("\n") + gl.getProgramInfoLog(k.p)); };
  const programs = { rays: compile(FULL_V, RAYS), net: compile(NET_V, NET_F), photo: compile(FULL_V, PHOTO), copy: compile(FULL_V, COPY), print: compile(FULL_V, PRINT) };
  const soon = gl.getExtension("KHR_parallel_shader_compile");
  if (soon) while (Object.values(programs).some((k) => !gl.getProgramParameter(k.p, soon.COMPLETION_STATUS_KHR))) await new Promise((r) => setTimeout(r, 15));
  Object.values(programs).forEach(check);
  let used = null;
  const use = (k) => { gl.useProgram(k.p); used = k; };
  const put = (name, v) => {
    const l = (used.spots[name] ??= gl.getUniformLocation(used.p, name)); if (l === null) return;
    if (typeof v === "number") gl.uniform1f(l, v); else if (v.int !== undefined) gl.uniform1i(l, v.int); else if (v.ints) gl.uniform2i(l, ...v.ints);
    else if (v.many) gl.uniform4fv(l, v.many); else gl[`uniform${v.length}f`](l, ...v);
  };
  const texture = (target, inside, w, h, format, type, data, filter = gl.LINEAR, d) => {
    const t = gl.createTexture(); gl.bindTexture(target, t);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(target, k, filter);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(target, k, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (d) gl.texImage3D(target, 0, inside, w, h, d, 0, format, type, data); else gl.texImage2D(target, 0, inside, w, h, 0, format, type, data);
    return t;
  };
  const target = (w, h, n = 1, inside = gl.RGBA16F, type = gl.HALF_FLOAT, filter = gl.LINEAR) => {
    const f = gl.createFramebuffer(), t = Array.from({ length: n }, () => texture(gl.TEXTURE_2D, inside, w, h, gl.RGBA, type, null, filter));
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0));
    gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    return { f, t, w, h, drop() { gl.deleteFramebuffer(f); t.forEach((x) => gl.deleteTexture(x)); } };
  };
  const bind = (unit, name, t, kind = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, t); put(name, { int: unit }); };
  const onto = (t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.f : null); gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height); };
  const empty = gl.createVertexArray(); gl.bindVertexArray(empty);

  const volume = texture(gl.TEXTURE_3D, gl.RG16F, facts.n[0], facts.n[1], gl.RG, gl.FLOAT, shape.grid, gl.LINEAR, facts.n[2]);
  const sky = texture(gl.TEXTURE_2D, gl.R8, facts.sky.w, facts.sky.h, gl.RED, gl.UNSIGNED_BYTE, shape.sky);
  const sums = texture(gl.TEXTURE_2D, gl.RGBA32F, SUM, 2, gl.RGBA, gl.FLOAT, null, gl.NEAREST);
  const LIGHT = small ? 640 : 1024, net = (w, h) => Object.assign(target(w, h, 3, deep ? gl.RGBA32F : gl.RGBA16F, deep ? gl.FLOAT : gl.HALF_FLOAT, gl.NEAREST), { net: [w, h] });
  const fine = net(...(small ? [320, 224] : [512, 352])), coarse = net(...(small ? [200, 140] : [288, 200])), light = target(LIGHT, LIGHT);
  let shot = null, sum = null, quick = null, trail = null, ticks = 0, type = texture(gl.TEXTURE_2D, gl.RGBA8, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

  // ---------- volume to height ----------
  const { vol, volStep, brim, full, floor: FLOOR } = facts;
  const volumeAt = (y) => { const k = Math.min(vol.length - 2, Math.max(0, y / volStep)), i = Math.floor(k); return vol[i] + (vol[i + 1] - vol[i]) * (k - i); };
  const heightOf = (v) => {
    if (v >= full) return brim;
    let a = 0, b = vol.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (vol[m] < v) a = m; else b = m; }
    return Math.max(FLOOR, Math.min(brim, (a + (v - vol[a]) / Math.max(vol[b] - vol[a], 1e-6)) * volStep));
  };

  const view = { w: 1, h: 1, ratio: 1, scale: 2.4, x: 0, y: 0, lean: 0.2, fov: 0.3 };
  const now = { yaw: 0, tilt: [0, 0], sway: [0, 0], wave: [0, 0], ripple: [0, 0], edges: [], over: 0, top: 0 };
  const look = {
    lamp: [-0.44, 0.41, -0.80], cast: [0.97, 1.7, 1.5, 0.95], lampSize: 0.03, thin: 0.3, key: 0.72, sky: 0.30, milk: [0.5, 0.62, 16], glassInk: [0.0016, 0.0007, 0.0008], gain: 1, sheet: -130, deep: [2.2, 58],
  };
  const data = new Float32Array(SUM * 8);
  const turned = () => Math.abs(Math.sin(now.yaw)) ** 1.4; // 0 from the side, 1 from the toe or the heel
  /** parts: how much of the bottle each layer fills, from the bottom up, 1 = full to the brim. */
  function fill(parts) {
    let v = 0; const edges = [FLOOR], ends = turned();
    for (const p of parts) { v += p * full; edges.push(heightOf(v)); }
    now.edges = edges; now.over = Math.max(0, v - full); now.top = edges.at(-1); now.spilled = [0, 0, 0];
    for (let k = parts.length - 1, left = now.over; k >= 0 && left > 1e-6; k--) { const from = Math.min(left, parts[k] * full); left -= from; for (let c = 0; c < 3; c++) now.spilled[c] += (DYES[k].ink[c] * from) / now.over; }
    // running totals of what dims and what scatters, over height
    const sumA = [0, 0, 0], sumS = [0, 0, 0, 0], dy = (SUM_HIGH - SUM_LOW) / (SUM - 1);
    for (let i = 0; i < SUM; i++) {
      const y = SUM_LOW + i * dy;
      if (i > 0) for (let k = 0; k < parts.length; k++) {
        const lo = k === 0 ? -1e3 : edges[k], hi = k === parts.length - 1 || edges[k + 1] >= now.top ? (edges[k] < now.top || k === parts.length - 1 ? 1e3 : edges[k]) : edges[k + 1];
        const part = Math.max(0, Math.min(y, hi) - Math.max(y - dy, lo)); if (part <= 0) continue;
        const d = DYES[k], milk = d.milk + d.haze * ends;
        for (let c = 0; c < 3; c++) { sumA[c] += part * d.ink[c]; sumS[c] += part * milk * d.glow[c]; }
        sumS[3] += part * milk;
        if (hi === 1e3) break;
      }
      data.set(sumA, i * 4); data[i * 4 + 3] = 0; data.set(sumS, (SUM + i) * 4);
    }
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, sums);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, SUM, 2, 0, gl.RGBA, gl.FLOAT, data);
  }

  // ---------- what runs over ----------
  // Beads run down from the lowest point of the collar, one after the other. What they don't hold lies on the table.
  const BEADS = [ // where, half width, bend, starts after (ml), at the bottom after (ml more), how much wider it gets
    [67, 6.4, 2.6, 0, 8, 5], [46, 4.0, -1.6, 6, 80, 0], [90, 4.8, 2.0, 16, 95, 0],
  ];
  const ARMS = [[0, 0.12, 0.52, 1], [-0.42, 0.72, 0.60, 1.2], [0.62, 0.86, 0.58, 1.15], [0.05, 1.30, 0.50, 1.1], [-1.12, 1.02, 0.30, 1], [1.36, 1.22, 0.27, 1]]; // x, z, how wide, how flat, for a puddle of size 1
  const PUDDLE = (() => { let n = 0; for (let x = -2; x < 2.4; x += 0.02) for (let z = -1; z < 2.4; z += 0.02) if (ARMS.some(([a, b, r, f]) => Math.hypot(x - a, (z - b) * f) < r)) n++; return n * 0.0004; })(); // its area
  function spill() {
    const v = now.over, runs = new Float32Array(20), pool = new Float32Array(24);
    if (v <= 0.02) return { runs, pool, wet: 0, high: 0, ink: [0, 0, 0] };
    let held = 0;
    BEADS.forEach(([x, r, bend, from, long, more], i) => {
      const t = Math.min(1, Math.max(0, (v - from) / long)); if (t <= 0) return;
      const wide = r * Math.min(1, 0.45 + 1.2 * Math.sqrt(t)) + more * Math.min(1, v / 160), tip = brim - brim * (1 - (1 - t) ** 1.7);
      runs.set([x, tip, wide, bend], i * 4); held += (0.24 * wide * wide * (brim - tip) + 0.8 * wide ** 3) / 1000;
    });
    const left = Math.max(0, v - held), high = 3.6 * Math.min(1, Math.sqrt(left / 5)) + 2.8 * Math.min(1, left / 180);
    if (left > 0.05) {
      // a puddle that starts at the foot of the first trail and spreads towards us: its area times its height is what ran over
      const R = Math.sqrt((left * 1000) / Math.max(high * 0.9, 0.2) / PUDDLE);
      ARMS.forEach(([x, z, r, flat], i) => pool.set([67 + x * R, 46 + z * R, r * R, flat], i * 4));
    }
    return { runs, pool, wet: Math.min(1, v / 8), high, ink: (now.spilled ?? [0, 0, 0]).map((x) => 0.0012 + x) };
  }

  // ---------- one picture ----------
  const TABLE = [-380, -170, 900, 760];
  function shared(over) {
    const c = Math.cos(now.yaw), s = Math.sin(now.yaw);
    bind(0, "uVol", volume, gl.TEXTURE_3D); bind(1, "uSum", sums); bind(2, "uSky", sky);
    put("uLo", facts.lo); put("uN", facts.n); put("uStep", facts.step); put("uTurn", [c, s, MIDDLE, 0]);
    put("uTop", now.top + (over.wet > 0 ? 1.3 * over.wet : 0)); put("uFloor", FLOOR); put("uTilt", [...now.tilt, ...now.ripple]); put("uSway", [...now.sway, ...now.wave]);
    put("uLip", over.wet > 0 ? 1.4 - 2.6 * over.wet : 1.4); put("uSumY", [SUM_LOW, SUM_HIGH - SUM_LOW]);
    put("uRun[0]", { many: over.runs }); put("uWet", over.wet); put("uRim", brim); put("uPool[0]", { many: over.pool }); put("uPoolHigh", over.high); put("uPoolInk", over.ink);
    const k = facts.sky; put("uSkyBox", [k.x - k.cell / 2, k.z - k.cell / 2, k.w * k.cell, k.h * k.cell]);
    put("uGlassInk", look.glassInk); put("uLamp", lampNow);
  }
  let lampNow = look.lamp;
  const BEAM = [200, 112, 66, 0];
  function camera() {
    const hy = Math.tan(view.fov / 2), hx = (hy * view.w) / view.h, far = view.h / 2 / hy / view.scale, up = Math.sin(view.lean), flat = Math.cos(view.lean), mid = 52;
    return { eye: [0, mid + up * far, flat * far], right: [1, 0, 0], up: [0, flat, -up], ahead: [0, -up, -flat], mid, hx, hy, sx: -((view.x / view.w) * 2 - 1) * hx, sy: -(1 - (view.y / view.h) * 2) * hy };
  }
  function expose(i, onto_, over, beam = fine, part = 0, parts = 1) {
    // the lamp is a small disc: every sample takes the light from another point of it
    const l = look.lamp, r = i ? Math.sqrt(radical(i, 5)) * look.lampSize : 0, a = i * 2.39996;
    lampNow = [l[0] + Math.cos(a) * r, l[1] + Math.sin(a) * r * 0.7, l[2] + Math.sin(a) * r * 0.7];
    gl.disable(gl.BLEND);
    if (!part) { // the light on the table is the same for every part
    use(programs.rays); onto(beam); shared(over); put("uBeam", BEAM); put("uThin", look.thin); put("uCast", look.cast); put("uSteps", { int: 170 }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    use(programs.net); onto(light); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    bind(3, "uAt", beam.t[0]); bind(4, "uInk", beam.t[1]); bind(5, "uFlat", beam.t[2]); put("uCast", look.cast); put("uNet", { ints: beam.net }); put("uTable", TABLE); put("uLamp", lampNow); put("uBeam", BEAM);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6 * (beam.w - 1) * (beam.h - 1), 2);
    gl.disable(gl.BLEND);
    }
    use(programs.photo); onto(onto_); shared(over); bind(3, "uLight", light.t[0]); put("uTable", TABLE);
    const c = camera(); put("uEye", c.eye); put("uRight", c.right); put("uUp", c.up); put("uAhead", c.ahead); put("uLens", [c.hx, c.hy, c.sx, c.sy]);
    put("uJitter", i ? [radical(i, 2) - 0.5, radical(i, 3) - 0.5] : [0, 0]); put("uPixels", [onto_.w, onto_.h]);
    put("uMilk", [...look.milk, 0]); put("uDeep", look.deep); put("uTurned", turned()); put("uMix", [look.key, look.sky, 0, i]); bind(4, "uType", type); put("uSheet", look.sheet); put("uSteps", { int: small ? 190 : 260 });
    if (parts > 1) { const y = (k) => Math.round((onto_.h * k) / parts); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y(part), onto_.w, y(part + 1) - y(part)); }
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST);
  }
  function show(from) { use(programs.print); onto(null); gl.disable(gl.BLEND); bind(3, "uShot", from.t[0]); bind(4, "uType", type); put("uGain", look.gain); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function blend(from, into, share) {
    use(programs.copy); onto(into); gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, share); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
    bind(3, "uShot", from.t[0]); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
  }
  const add = (i) => blend(shot, sum, 1 / (i + 1));

  let count = 0, part = 0, parts = 1;
  const api = {
    facts, view, now, look, fill, heightOf, volumeAt, gl,
    size(w, h, ratio) {
      if (w === view.w && h === view.h && ratio === view.ratio && shot) return;
      Object.assign(view, { w, h, ratio }); canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
      for (const t of [shot, sum, quick, trail]) t?.drop();
      shot = target(canvas.width, canvas.height); sum = target(canvas.width, canvas.height); quick = trail = null; count = part = 0;
    },
    /** The headline, white on black, as large as the picture. */
    type(page) {
      gl.deleteTexture(type); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      type = texture(gl.TEXTURE_2D, gl.RGBA8, page.width, page.height, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, page); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.generateMipmap(gl.TEXTURE_2D); count = part = 0;
    },
    /**
     * One fast picture of about so many pixels, for when something moves. A single sample sparkles, so it melts into the last ones:
     * a little while the shoe is fast, a lot once it is nearly at rest. speed: 0 for almost still, 1 for fast.
     */
    move(budget = 9e5, speed = 1) {
      const q = Math.min(1, Math.sqrt(budget / (canvas.width * canvas.height))), w = Math.round((canvas.width * q) / 8) * 8, h = Math.round((canvas.height * q) / 8) * 8;
      let share = count ? 1 : 0.1 + 0.45 * Math.min(1, speed);
      if (!quick || quick.w !== w || quick.h !== h) { quick?.drop(); trail?.drop(); quick = target(w, h); trail = target(w, h); share = 1; }
      expose(1 + (ticks++ % 24), quick, spill(), coarse); blend(quick, trail, share); show(trail); count = part = 0;
    },
    /** Draws one picture and waits until it is there, without holding up the page. Gives back how long it took, in ms. */
    async time() {
      const from = performance.now(); api.move(Infinity);
      const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
      while (gl.getSyncParameter(done, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - from < 3100) await new Promise((r) => setTimeout(r, 4));
      gl.deleteSync(done); return performance.now() - from;
    },
    /** Gives the graphics chip back, with everything that still waits in line for it. */
    drop() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
    /**
     * One more sample of a picture that rests, or only one of `split` bands of it, so that a slow computer can scroll and answer in between.
     * The last moving picture stays until there are three samples, because one alone is grainy. Gives back how many it has.
     */
    rest(split = 1) {
      if (!part) parts = split;
      expose(count, shot, spill(), fine, part, parts);
      if (++part < parts) return count;
      part = 0; add(count); count++; if (count > 2) show(sum); return count;
    },
    still(n) { count = 0; for (let i = 0; i < n; i++) { const over = spill(); expose(count, shot, over); add(count); count++; if (i % 8 === 7) gl.flush(); } show(sum); },
    /** The point of the glass or the liquid that is farthest to the right (side 1) or left (-1) at a height: [X, Z] in the room. toward: look a little more to the front, in radians. */
    edge(what, y, side = 1, toward = 0) {
      const c = Math.cos(now.yaw), s = Math.sin(now.yaw), t = facts[what], X = side * Math.cos(toward), Z = Math.sin(toward), a = Math.atan2(s * X + c * Z, s * Z - c * X);
      const turn = (((a / (2 * Math.PI)) * 72) % 72 + 72) % 72, row = Math.max(0, Math.min(t.length - 2, (y - 2) / 2)), r = Math.floor(row);
      const slice = (j) => t[r][j % 72] + (t[r + 1][j % 72] - t[r][j % 72]) * (row - r), reach = (k) => { const i = Math.floor(k), f = k - i; return slice(i) + (slice(i + 1) - slice(i)) * f; };
      const h = reach(turn), dh = (reach((turn + 1.5) % 72) - reach((turn + 70.5) % 72)) / ((3 * 2 * Math.PI) / 72), x = MIDDLE - (h * Math.cos(a) - dh * Math.sin(a)), z = h * Math.sin(a) + dh * Math.cos(a);
      return [c * x + s * z, c * z - s * x];
    },
    /** A point of the room (mm: right, up, towards us) on the page, in CSS pixels. */
    spot(X, y, Z = 0) {
      const k = camera(), v = [X - k.eye[0], y - k.eye[1], Z - k.eye[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], d = dot(v, k.ahead);
      return [((dot(v, k.right) / d - k.sx) / k.hx / 2 + 0.5) * view.w, (0.5 - (dot(v, k.up) / d - k.sy) / k.hy / 2) * view.h];
    },
    /** How far the liquid has swung up or down at a place of the room, in mm. The same sum as in the shader. */
    lift(X, y, Z = 0) {
      const h = Math.max(0, Math.min(1, (y - FLOOR) / Math.max(now.top - FLOOR, 1))), mid = 4 * h * (1 - h), c = Math.cos(now.yaw), s = Math.sin(now.yaw);
      const qx = MIDDLE - (c * X - s * Z) - (145 + (84 - 145) * h), qz = s * X + c * Z;
      return (now.tilt[0] * qx + now.tilt[1] * qz) * h * h + (now.sway[0] * qx + now.sway[1] * qz) * mid + now.ripple[0] * Math.sin(qx * 0.052 + now.ripple[1]) * Math.cos(qz * 0.045 + now.ripple[1] * 0.6) * h + now.wave[0] * Math.sin(qx * 0.034 - now.wave[1]) * mid;
    },
    /** Where the puddle can be pointed at: the end of the arm that lies farthest to the right and to the front. Null when nothing has run over, or when a line from the right would have to cross the shoe. */
    pool() {
      const { pool, high } = spill(); if (high < 0.3) return null;
      const c = Math.cos(now.yaw), s = Math.sin(now.yaw); let best = null;
      const hidden = (X, Z) => { // from that spot towards us: is the shoe in the way?
        for (let on = Z; on < Z + 330; on += 6) { const x = MIDDLE - (c * X - s * on), z = s * X + c * on; if (facts.glass[1].every((h, k) => x * Math.cos((k * Math.PI) / 36) + z * Math.sin((k * Math.PI) / 36) <= h)) return true; }
        return false;
      };
      for (let i = 0; i < 24; i += 4) { const [x, z, r] = pool.subarray(i, i + 3); if (r <= 0) continue; const qx = MIDDLE - x, X = c * qx + s * z + r * 0.86, Z = -s * qx + c * z; if ((!best || X + Z * 0.9 > best[0] + best[1] * 0.9) && X > -45 && !hidden(X, Z)) best = [X, Z]; }
      return best;
    },
    /** A point of the shoe (its own mm) on the page, in CSS pixels. */
    where([x, y, z]) {
      const c = Math.cos(now.yaw), s = Math.sin(now.yaw), qx = MIDDLE - x, X = c * qx + s * z, Z = -s * qx + c * z, k = camera();
      const v = [X - k.eye[0], y - k.eye[1], Z - k.eye[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], d = dot(v, k.ahead);
      return [((dot(v, k.right) / d - k.sx) / k.hx / 2 + 0.5) * view.w, (0.5 - (dot(v, k.up) / d - k.sy) / k.hy / 2) * view.h];
    },
  };
  return api;
}
