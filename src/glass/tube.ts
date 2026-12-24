// A straight glass, worked out and not painted: what the eye gets from each point across a round glass full of dyed water.
// Light goes in at the front, bends at the glass and at the liquid, loses color on its way, and leaves at the back in another
// direction, where it meets a bright wall, a lamp or a dark card. All of that only depends on how far from the middle one looks,
// so a tube full of one liquid is a CSS gradient. Same dyes and same room as the shoe.
import type { Color, Dye } from "./dyes.ts";

const GLASS = 1.5, LIQUID = 1.36, WALL = 0.91; // the bends, and the inner radius as a part of the outer one
type Way = [x: number, y: number, z: number]; // right, up, towards us

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const PAPER = 0.846; // the page, as light

/** The room around the glass, as light in one direction: a white wall behind, a dimmer room in front, a table below, lamps, and black cards that draw the edges. */
function room([x, y, z]: Way): number {
  const flat = Math.max(Math.hypot(x, z), 1e-3), back = -z / flat, side = Math.abs(x / flat);
  if (y < -0.02) return mix(PAPER, 0.55, step(0, 1, back < 0 ? -back : 0)) * mix(1, 0.62, step(0.75, 1, -y));
  let light = mix(mix(0.3, 0.45, step(0, 0.9, y)), mix(PAPER, 0.62, step(0.05, 0.9, y)), step(-0.25, 0.55, back));
  light = mix(light, 0.05, step(0.62, 0.78, side) * (1 - step(0.95, 0.99, side)) * step(0.75, 0.45, y));
  light += 2.6 * step(0.9, 0.95, y) * step(-0.75, -0.2, -Math.abs(z)); // the lamp in the ceiling
  if (z > 0) light += 3.2 * step(-0.99, -0.95, x) * (1 - step(-0.86, -0.8, x)) + 1.3 * step(0.84, 0.88, x) * (1 - step(0.93, 0.96, x)); // two tall ones, left and right of us
  return light;
}

function mirror(cos: number, from: number, to: number): number {
  const sin2 = (from / to) ** 2 * (1 - cos * cos); if (sin2 >= 1) return 1;
  const c = Math.sqrt(1 - sin2), a = (from * cos - to * c) / (from * cos + to * c), b = (from * c - to * cos) / (from * c + to * cos);
  return (a * a + b * b) / 2;
}

export type Inside = Dye | "air" | "glass";
/** The color at a place across the glass, from -1 to 1. along: "y" for a glass that stands, "x" for one that lies. what: a liquid, nothing, or glass all the way through, as in the foot. */
export function seen(at: number, what: Inside, wide: number, along: "x" | "y"): Color {
  const dye = typeof what === "string" ? null : what, inner = what === "air" ? 1 : LIQUID;
  const r = Math.min(0.9995, Math.abs(at)), side = Math.sign(at) || 1, way = (turn: number, z: number): Way => (along === "y" ? [side * Math.sin(turn), 0, z * Math.cos(turn)] : [0, -side * Math.sin(turn), z * Math.cos(turn)]);
  const out = Math.asin(r), F = mirror(Math.cos(out), 1, GLASS), inGlass = Math.asin(r / GLASS);
  let bend = 2 * (out - inGlass), long = 0;
  if (what !== "glass" && r / inner < WALL) { // in and out of what is inside, which is less dense than the glass
    bend += 2 * (Math.asin(r / GLASS / WALL) - Math.asin(r / inner / WALL)); long = 2 * Math.sqrt(WALL * WALL - (r / inner) ** 2) * (wide / 2);
  }
  const back = room(way(-bend, -1)), front = room(way(2 * out, 1)); // what shines through, and what is mirrored
  return [0, 1, 2].map((i) => {
    if (!dye) return F * front + (1 - F) ** 2 * back;
    const lost = dye.ink[i]! * long, milk = dye.milk * long, through = Math.exp(-lost - milk);
    const lit = (dye.glow[i]! * milk * (1 - through)) / Math.max(lost + milk, 1e-6);
    return F * front + (1 - F) ** 2 * (back * through + 0.9 * lit);
  }) as Color;
}

/** Light to a color of the screen. Bright parts roll off softly, as in the picture of the shoe. */
export function toScreen(light: Color): string {
  const p = Math.max(...light), a = 0.8, n = p > a ? 1 - ((1 - a) * (1 - a)) / (p + 1 - 2 * a) : p, k = p > 0 ? n / p : 1, pale = p > a ? 1 - 1 / (0.22 * (p - n) + 1) : 0;
  const hex = light.map((c) => mix(c * k, n, pale)).map((c) => Math.round(255 * Math.min(1, Math.max(0, c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055))));
  return `#${hex.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

// close together at the edges, where everything happens
const PLACES = [0, 0.004, 0.012, 0.024, 0.04, 0.06, 0.085, 0.115, 0.15, 0.2, 0.26, 0.33, 0.41, 0.5, 0.59, 0.67, 0.74, 0.8, 0.85, 0.885, 0.915, 0.94, 0.96, 0.976, 0.988, 0.996, 1];
/** A CSS gradient across the glass. wide: how wide it is, in mm: the wider, the darker the dye. */
export const across = (what: Inside, along: "x" | "y", wide = 60) => `linear-gradient(to ${along === "y" ? "right" : "bottom"}, ${PLACES.map((p) => `${toScreen(seen(p * 2 - 1, what, wide, along))} ${+(p * 100).toFixed(1)}%`).join(", ")})`;
