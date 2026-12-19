import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

// The studio's entry page is studio.html; every challenge is reached from it.
export default defineConfig({
  plugins: [vue()],
  base: "./",
  server: { open: "/studio.html" },
  preview: { open: "/studio.html" },
  build: { rollupOptions: { input: "studio.html" } },
});
