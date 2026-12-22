import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";
import { execSync } from "node:child_process";

// The commit the site is built from: GitHub Actions gives it, locally git does.
function commit() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "";
  }
}

// Four pages: index.html (the site's home page, styled with Tailwind),
// studio.html (the studio; every challenge is reached from it) and
// play.html (a game from a link, played on the phones) and privacy.html.
export default defineConfig({
  plugins: [vue(), tailwindcss()],
  base: "./",
  // Several pages, no single-page fallback: a missing file is a 404 rather
  // than the home page under the wrong address. Files in public/ (the games'
  // pages) are served and copied as they are.
  appType: "mpa",
  // For the footers' "last deployed" line (src/build.js).
  define: { __BUILD__: JSON.stringify({ sha: commit(), time: new Date().toISOString() }) },
  server: { open: "/studio.html" },
  preview: { open: "/studio.html" },
  build: { rollupOptions: { input: ["index.html", "studio.html", "play.html", "privacy.html"] } },
});
