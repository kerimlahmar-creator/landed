// The eight liquids. The shoe and the two straight glasses are filled from the same bottles.
export type Color = [red: number, green: number, blue: number];
export interface Dye {
  /** How much light it takes away per mm, for red, green and blue. */
  ink: Color;
  /** The color of what floats in it, how much of that there is, and how much more when the shoe is seen from its ends. */
  glow: Color;
  milk: number;
  haze: number;
}

export const toLight = (hex: string): Color =>
  [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Color;

/** clear: what white light looks like after so many mm. */
const dye = (clear: string, after: number, cloud: string, milk: number, haze = 0): Dye => ({ ink: toLight(clear).map((c) => -Math.log(Math.max(c, 0.004)) / after) as Color, glow: toLight(cloud), milk, haze });

/** From the sole to the collar, in the order of the layers. */
export const DYES: Dye[] = [
  dye("#2a7d42", 24, "#38a05a", 0.045), // materials, bottle green
  dye("#ffbe1f", 9, "#ffc93a", 0.075), // workers, saffron
  dye("#6b30a4", 16, "#8246c4", 0.05), // factory, violet
  dye("#ffffff", 40, "#ffffff", 0.4), // shipping, milk
  dye("#f0101c", 13, "#ff1f28", 0.06), // tariff, red
  dye("#0a5aa8", 78, "#1c78c8", 0.016), // brand, deep sea
  // From the toe or the heel one looks through the pale layers onto the dark ones below. More cloud there keeps them readable.
  dye("#7fdcbc", 82, "#9fe9cb", 0.0016, 0.009), // store, sea glass
  dye("#eef6fa", 120, "#ffffff", 0.0002, 0.004), // discount, clear water
];
/** What shoppers pay of the rise. Red stays the color of the tariff itself. */
export const INK = dye("#2b363d", 15, "#56646d", 0.05);
/** The same liquids as lines and small marks. */
export const LINES = ["#2a7d42", "#d89a00", "#6b30a4", "#8d999f", "#d3121d", "#0a5596", "#3f9f80", "#8fa1a9"];
