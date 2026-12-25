// The shoe as numbers, without a graphics chip: what is in shoe.bin, and how high a liquid stands in it. Millimetres and millilitres.
export interface Facts {
  /** The grid: how many points across, up and deep, where the first one is, and how far apart they are. */
  n: [number, number, number]; lo: [number, number, number]; step: number;
  /** Where the liquid starts, where it runs over, and how much fits in between. */
  floor: number; brim: number; full: number;
  /** How much fits below each height, in steps of volStep from the table up. */
  vol: number[]; volStep: number;
  /** How far the glass and the liquid reach, in 72 directions, at every second millimetre of height. */
  glass: number[][]; liquid: number[][];
  sky: { x: number; z: number; w: number; h: number; cell: number };
}

/** shoe.bin: a line of facts, then two grids of distances and a picture of how much sky the table sees. In the grid each point has two numbers: to the outside of the shoe, and to the space for the liquid. Below 0 is inside. */
export function unpack(raw: ArrayBuffer): { facts: Facts; grid: Float32Array; sky: Uint8Array } {
  const long = new DataView(raw).getUint32(0, true), facts = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, long))) as Facts;
  const [nx, ny, nz] = facts.n, count = nx * ny * nz, grid = new Float32Array(count * 2);
  let at = 4 + long;
  for (let part = 0; part < 2; part++) {
    const low = new Uint8Array(raw, at, count), high = new Int8Array(raw, at + count, count);
    for (let r = 0, i = 0; r < ny * nz; r++) for (let x = 0, a = 0, b = 0; x < nx; x++, i++) {
      const step = low[i]! + high[i]! * 256, v = x === 0 ? step : x === 1 ? step + b : step + 2 * b - a;
      a = b; b = v; grid[i * 2 + part] = v / 64;
    }
    at += count * 2;
  }
  return { facts, grid, sky: new Uint8Array(raw, at, facts.sky.w * facts.sky.h) };
}

/** How much fits below a height, and how high so much liquid stands. */
export function measure({ vol, volStep, brim, full, floor }: Facts) {
  const volumeAt = (y: number) => { const k = Math.min(vol.length - 2, Math.max(0, y / volStep)), i = Math.floor(k); return vol[i]! + (vol[i + 1]! - vol[i]!) * (k - i); };
  const heightOf = (v: number) => {
    if (v >= full) return brim;
    let a = 0, b = vol.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (vol[m]! < v) a = m; else b = m; }
    return Math.max(floor, Math.min(brim, (a + (v - vol[a]!) / Math.max(vol[b]! - vol[a]!, 1e-6)) * volStep));
  };
  /** The height of each border between two layers, from the sole up, and how much runs over. parts: how much of the shoe each layer fills, 1 is full to the brim. */
  const pour = (parts: number[]) => { let v = 0; const edges = [floor]; for (const p of parts) { v += p * full; edges.push(heightOf(v)); } return { edges, over: Math.max(0, v - full) }; };
  return { volumeAt, heightOf, pour };
}
