import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";

// Three pages: index.html (the site's home page, styled with Tailwind),
// studio.html (the studio; every challenge is reached from it) and
// play.html (a game from a link, played on the phones).
export default defineConfig({
  plugins: [vue(), tailwindcss()],
  base: "./",
  // Several pages, no single-page fallback: a missing file is a 404 rather
  // than the home page under the wrong address. Files in public/ (the games'
  // pages) are served and copied as they are.
  appType: "mpa",
  server: { open: "/studio.html" },
  preview: { open: "/studio.html" },
  build: { rollupOptions: { input: ["index.html", "studio.html", "play.html"] } },
});
