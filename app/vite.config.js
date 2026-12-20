import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";

// Two pages: index.html (the site's home page, styled with Tailwind) and
// studio.html (the studio; every challenge is reached from it).
export default defineConfig({
  plugins: [vue(), tailwindcss()],
  base: "./",
  server: { open: "/studio.html" },
  preview: { open: "/studio.html" },
  build: { rollupOptions: { input: ["index.html", "studio.html"] } },
});
