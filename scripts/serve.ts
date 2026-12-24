// Builds the site into a temporary folder and serves it from there, for whoever wants to look at it: the check of the page, the camera, the pictures.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, preview } from "vite";

export async function serve(): Promise<{ url: string; close: () => Promise<void> }> {
  const root = join(import.meta.dirname, ".."), outDir = mkdtempSync(join(tmpdir(), "landed-page-"));
  await build({ root, logLevel: "warn", build: { outDir, emptyOutDir: true } });
  const server = await preview({ root, logLevel: "warn", build: { outDir }, preview: { port: 0, host: "127.0.0.1" } });
  return { url: server.resolvedUrls!.local[0]!, close: async () => { await server.close(); rmSync(outDir, { recursive: true, force: true }); } };
}
