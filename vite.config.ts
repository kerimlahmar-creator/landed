import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./", // keeps every address relative, so the site works in any folder of a server
  plugins: [react()],
  optimizeDeps: { entries: ["index.html"] }, // or Vite also reads old trials that have their own copy of React
  build: { chunkSizeWarningLimit: 900 },
});
