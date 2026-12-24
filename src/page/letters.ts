// The lettering on the boxes. Every letter is a line of constant width, bent at right angles with cut corners, as on
// shipping containers and team shirts. Making a letter taller only makes its straight parts longer.

const STEM_SHARE = 0.34; // how much of a letter's width one stem takes
const WIDE: Record<string, number> = { M: 1.28, W: 1.28, T: 0.94, L: 0.86, E: 0.9, F: 0.88 };

type Point = readonly [number, number];
const line = (points: Point[], closed = false) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`).join("") + (closed ? "Z" : "");

/** One letter as the middle line of its strokes, in a box w wide and h high, for strokes t thick. */
function letter(name: string, w: number, h: number, t: number): string {
  const l = t / 2, r = w - l, top = l, foot = h - l, mid = h / 2;
  const c = Math.min(t * 0.8, (r - l) * 0.42, (mid - top) * 0.6); // the cut corner
  const lip = c + Math.min(h * 0.09, t); // how far a C or an S curls back
  switch (name) {
    case "A": return line([[l, h], [l, top + c], [l + c, top], [r - c, top], [r, top + c], [r, h]]) + line([[l, h * 0.58], [r, h * 0.58]]);
    case "B": return line([[l, top], [r - c, top], [r, top + c], [r, mid - c], [r - c, mid], [r, mid + c], [r, foot - c], [r - c, foot], [l, foot]], true) + line([[l, mid], [r - c, mid]]);
    case "C": return line([[r, top + lip], [r, top + c], [r - c, top], [l + c, top], [l, top + c], [l, foot - c], [l + c, foot], [r - c, foot], [r, foot - c], [r, foot - lip]]);
    case "D": return line([[l, top], [r - c, top], [r, top + c], [r, foot - c], [r - c, foot], [l, foot]], true);
    case "E": return line([[w, top], [l, top], [l, foot], [w, foot]]) + line([[l, mid], [w * 0.88, mid]]);
    case "F": return line([[w, top], [l, top], [l, h]]) + line([[l, mid], [w * 0.88, mid]]);
    case "G": return line([[r, top + lip], [r, top + c], [r - c, top], [l + c, top], [l, top + c], [l, foot - c], [l + c, foot], [r - c, foot], [r, foot - c], [r, mid], [w * 0.52, mid]]);
    case "H": return line([[l, 0], [l, h]]) + line([[r, 0], [r, h]]) + line([[l, mid], [r, mid]]);
    case "I": return line([[l, 0], [l, h]]);
    case "K": return line([[l, 0], [l, h]]) + line([[r, 0], [r, mid - c], [r - c, mid], [r, mid + c], [r, h]]) + line([[l, mid], [r - c, mid]]);
    case "L": return line([[l, 0], [l, foot], [w, foot]]);
    case "M": return line([[l, h], [l, 0]]) + line([[r, h], [r, 0]]) + line([[l, top], [w / 2, Math.min(h * 0.62, w * 0.95)], [r, top]]);
    case "N": return line([[l, h], [l, 0]]) + line([[r, h], [r, 0]]) + line([[l, top], [r, foot]]);
    case "O": return line([[l + c, top], [r - c, top], [r, top + c], [r, foot - c], [r - c, foot], [l + c, foot], [l, foot - c], [l, top + c]], true);
    case "P": return line([[l, h], [l, top], [r - c, top], [r, top + c], [r, mid - c], [r - c, mid], [l, mid]]);
    case "R": return line([[l, h], [l, top], [r - c, top], [r, top + c], [r, mid - c], [r - c, mid], [l, mid]]) + line([[r - c, mid], [r, mid + c], [r, h]]);
    case "S": return line([[r, top + lip], [r, top + c], [r - c, top], [l + c, top], [l, top + c], [l, mid - c], [l + c, mid], [r - c, mid], [r, mid + c], [r, foot - c], [r - c, foot], [l + c, foot], [l, foot - c], [l, foot - lip]]);
    case "T": return line([[0, top], [w, top]]) + line([[w / 2, top], [w / 2, h]]);
    case "U": return line([[l, 0], [l, foot - c], [l + c, foot], [r - c, foot], [r, foot - c], [r, 0]]);
    case "W": return line([[l, 0], [l, h]]) + line([[r, 0], [r, h]]) + line([[l, foot], [w / 2, h - Math.min(h * 0.62, w * 0.95)], [r, foot]]);
    case "Y": return line([[l, 0], [l, mid - c], [l + c, mid], [r - c, mid], [r, mid - c], [r, 0]]) + line([[w / 2, mid], [w / 2, h]]);
    default: return "";
  }
}

export interface Lettering {
  /** Path data for each letter, with its place from the left. */
  letters: { d: string; x: number }[];
  /** Thickness of the strokes. */
  stem: number;
  /** Letters lower than about five strokes are drawn at that height and pressed flat, so that stems stay thick. */
  press: number;
}

/** Sets a word to exactly this width and height. */
export function setWord(word: string, width: number, height: number, thickest = 40): Lettering {
  const names = [...word];
  const units = names.reduce((sum, n) => sum + (n === "I" ? STEM_SHARE : (WIDE[n] ?? 1)), 0);
  const gapShare = 0.15;
  const unit = width / (units + gapShare * (names.length - 1));
  const stem = Math.min(unit * STEM_SHARE, thickest);
  const drawn = Math.max(height, stem * 5.3);
  let x = 0;
  const letters = names.map((n) => {
    const w = n === "I" ? stem : unit * (WIDE[n] ?? 1);
    const placed = { d: letter(n, w, drawn, stem), x };
    x += w + unit * gapShare;
    return placed;
  });
  // "I" is as wide as a stem. If stems were capped, spread what is left between the letters.
  const spare = (width - (x - unit * gapShare)) / Math.max(1, names.length - 1);
  letters.forEach((l, i) => (l.x += i * spare));
  return { letters, stem, press: height / drawn };
}
