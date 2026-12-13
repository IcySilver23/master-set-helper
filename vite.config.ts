import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // Relative asset paths, so the built site works under a /repo-name/ path on GitHub Pages.
  base: "./",
  plugins: [react()],
  server: { host: "127.0.0.1", port: 5177 },
  preview: { host: "127.0.0.1", port: 5177 },
});
