// How the liquid moves. All of it in one place, so that the page and a film of it move alike.

/** A slope across (x) and towards us (z), and how fast each changes. */
type Slope = [x: number, z: number, vx: number, vz: number];
export interface Motion {
  yaw: number; spin: number; want: number; // how far the shoe is turned, how fast it turns, and where the hand wants it
  cents: number[]; flow: number[]; goal: number[];
  surface: Slope; borders: Slope;
  chop: number; clock: number; // small waves
}
export const resting = (cents: number[], yaw = 0): Motion => ({ yaw, spin: 0, want: yaw, cents: [...cents], flow: cents.map(() => 0), goal: [...cents], surface: [0, 0, 0, 0], borders: [0, 0, 0, 0], chop: 0, clock: 0 });

const swing = (s: Slope, k: 0 | 1, often: number, damp: number, push: number, dt: number) => {
  const v = (k + 2) as 2 | 3;
  s[v] += (push - s[k] * often * often - 2 * damp * often * s[v]) * dt;
  s[k] += s[v] * dt;
};
export function step(m: Motion, dt: number, still = false): void {
  const hand = (m.want - m.yaw) * 210 - m.spin * 27;
  m.spin += hand * dt; m.yaw += m.spin * dt;
  let pour = 0;
  m.goal.forEach((goal, i) => { m.flow[i]! += ((goal - m.cents[i]!) * 42 - m.flow[i]! * 12.4) * dt; m.cents[i]! += m.flow[i]! * dt; pour += Math.abs(m.flow[i]!); });
  if (still) { m.surface.fill(0); m.borders.fill(0); m.chop = 0; return; }
  // A turn leaves the liquid behind. On top it swings fast, 1.7 times a second; the borders between two liquids are lazy, 0.8 times.
  swing(m.surface, 0, 10.7, 0.1, -hand * 0.15, dt); swing(m.surface, 1, 12.4, 0.11, hand * 0.08, dt);
  swing(m.borders, 0, 5.2, 0.17, hand * 0.26, dt); swing(m.borders, 1, 6.3, 0.18, hand * 0.17, dt);
  m.chop += (Math.abs(hand) * 0.05 + Math.min(pour, 9000) * 0.0011 - m.chop * 1.7) * dt; m.clock += dt;
}
/** About how fast the picture changes: 0 still, 1 fast. */
export const speed = (m: Motion) => Math.min(1, Math.abs(m.spin) * 1.5 + m.flow.reduce((sum, f) => sum + Math.abs(f), 0) / 2500 + Math.hypot(m.surface[2], m.surface[3]) * 2.2 + Math.hypot(m.borders[2], m.borders[3]) * 2 + m.chop * 0.5);
export const restless = (m: Motion) =>
  Math.abs(m.want - m.yaw) + Math.abs(m.spin) * 0.2 > 4e-4 || m.goal.some((g, i) => Math.abs(g - m.cents[i]!) > 0.3 || Math.abs(m.flow[i]!) > 3) ||
  Math.max(Math.abs(m.surface[0]), Math.abs(m.surface[1]), Math.abs(m.surface[2]) * 0.1, Math.abs(m.surface[3]) * 0.1, Math.abs(m.borders[0]), Math.abs(m.borders[1]), Math.abs(m.borders[2]) * 0.18, Math.abs(m.borders[3]) * 0.18) > 2e-3 || m.chop > 0.03;
/** Puts everything where it is going. */
export function settle(m: Motion): void { m.yaw = m.want; m.spin = 0; m.cents = [...m.goal]; m.flow.fill(0); m.surface.fill(0); m.borders.fill(0); m.chop = 0; }
