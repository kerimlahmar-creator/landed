// Photographs the 3D shoe, whole and apart, for the moment before it has loaded and for browsers without 3D.
//   node src/shoe/make/pictures.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const shoe = join(dirname(fileURLToPath(import.meta.url)), ".."), photos = join(shoe, "../page/photos");
const server = await createServer({ root: shoe, configFile: false, logLevel: "warn", server: { port: 5190 } });
await server.listen();
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal"] });
try {
  // pixels per millimetre have to match PHOTOS in ShoeView.tsx
  for (const [name, width, height, query] of [["whole", 1200, 1094, `scale=${1200 / 360}&cut=800`], ["apart", 1100, 1300, `scale=${1060 / 420}&apart=1`]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on("pageerror", (e) => console.log(name, e.message));
    await page.goto(`${server.resolvedUrls.local[0]}make/pictures.html?${query}`);
    const { url, edges } = await (await page.waitForFunction(() => window.PICTURE, null, { timeout: 60000 })).jsonValue();
    const bytes = Buffer.from(url.split(",")[1], "base64");
    writeFileSync(join(photos, `${name}.webp`), bytes);
    if (name === "apart") writeFileSync(join(photos, "apart.json"), JSON.stringify(edges)); // where each part ends on the right
    console.log(name, bytes.length);
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
