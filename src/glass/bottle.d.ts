export type Spot = [x: number, y: number];
export interface Bottle {
  /** The size of the page part it fills, and where the shoe stands in it: the scale in CSS pixels per mm, and the point in the middle of the shoe. */
  readonly view: { w: number; h: number; ratio: number; scale: number; x: number; y: number; lean: number; fov: number };
  /** How it stands right now. All slopes are across (x) and towards us (z). edges: the height of each border between two layers, from the sole up. */
  readonly now: { yaw: number; tilt: [number, number]; sway: [number, number]; wave: [number, number]; ripple: [number, number]; edges: number[]; over: number; top: number };
  /** parts: how much of the shoe each layer fills, from the sole up. 1 is full to the collar, and what is more runs over. */
  fill(parts: number[]): void;
  size(w: number, h: number, ratio: number): void;
  /** The headline, white on black, as large as the picture. */
  type(page: HTMLCanvasElement): void;
  move(budget?: number, speed?: number): void;
  time(): Promise<number>;
  drop(): void;
  rest(split?: number): number;
  still(samples: number): void;
  edge(what: "glass" | "liquid", y: number, side?: 1 | -1, toward?: number): Spot;
  spot(X: number, y: number, Z?: number): Spot;
  lift(X: number, y: number, Z?: number): number;
  pool(): Spot | null;
}
export function makeBottle(canvas: HTMLCanvasElement, options?: { small?: boolean }): Promise<Bottle>;
