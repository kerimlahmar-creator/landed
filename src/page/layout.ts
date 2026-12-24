// Where everything in the picture sits, in pixels. The boxes are HTML and the shoe is 3D, and both take their places from here.
import { FOV } from "../shoe/lens.ts";

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const rad = Math.PI / 180;
const LID = 160; // depth of a container in the shoe's millimetres: the shoe is 112 deep and has to fit on top

export interface Room { w: number; h: number }
/** Narrow pictures have smaller words, and fewer of them. */
export const isSlim = (room: Room) => room.w < 520;

export interface Place {
  /** Pixels per dollar. */
  unit: number;
  /** Left edge and width of the boxes. */
  left: number;
  wide: number;
  /** The line the stack stands on. */
  base: number;
  /** How far the stack has sunk to make room for the parts of the shoe. */
  sink: number;
  /** Top edge of the front of the stack, with `sink`, and the height of the lid behind it. */
  top: number;
  lid: number;
  /** Where the 3D stage draws. `lid` is the floor in the shoe's millimetres, so that shadows end where the container ends. */
  shoe: { scale: number; lean: number; tall: number; x: number; ground: number; lid: { wide: number; deep: number; x: number } };
}

/** `shown` is the height of the stack in dollars, `full` the height of the whole scale, `apart` runs from 0 to 1. */
export function place({ w, h }: Room, shown: number, full: number, apart: number): Place {
  const slim = isSlim({ w, h });
  const left = slim ? 44 : 58;
  const wide = w - left;
  const base = h - (slim ? 8 : 24);
  const sky = slim ? 136 : Math.max(140, Math.min(290, h * 0.265)); // for the shoe
  const unit = (base - sky) / full;
  const k = apart * apart * (3 - 2 * apart);
  const still = base - shown * unit;
  const loops = 16; // the pull loops stand above the rest
  const upFor = (tall: number, lean: number) => (tall + loops) * Math.cos(lean) + 48 * Math.sin(lean) + (LID / 2) * Math.sin(lean);
  const beside = slim ? 116 : 176; // the names of the parts
  // the stack sinks only as far as the parts need
  const needed = ((wide - beside) / 326) * upFor(402, 16 * rad) + (slim ? 34 : 24);
  const sink = Math.max(0, Math.min(h - (slim ? 84 : 116), needed) - still) * k;
  const top = still + sink;

  const lean = mix(11, 16, k) * rad;
  const tall = mix(134, 402, k);
  const room = mix(wide * (slim ? 0.72 : 0.68), wide - beside, k);
  const scale = Math.min(room / 326, (top - (slim ? 4 : 10)) / upFor(tall, lean));
  // where a point of the floor lands on the screen, seen through the lens: z millimetres toward the viewer from the middle
  const far = h / 2 / Math.tan((FOV / 2) * rad) / scale, half = tall / 2;
  const floor = (z: number) => ((half * Math.cos(lean) + z * Math.sin(lean)) * scale * far) / (far + half * Math.sin(lean) - z * Math.cos(lean));
  const lid = floor(LID / 2) - floor(-LID / 2);
  const x = mix(left + wide - room / 2 - (slim ? 2 : 10), left + room / 2, k);
  return { unit, left, wide, base, sink, top, lid, shoe: { scale, lean, tall, x, ground: top - floor(LID / 2) + floor(0), lid: { wide: wide / scale, deep: LID, x: (left + wide / 2 - x) / scale } } };
}
