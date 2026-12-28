// Pictures of each challenge's printed page, for the studio's front page:
// app/public/thumbs/<lang>/<id>.webp. Each tool is opened with its own
// defaults and its first page photographed.
//
// Run with the studio's dev server and a headless Chromium listening for
// DevTools (its own profile: the script clears its saved settings):
//   cd app && npx vite --port 4799 &
//   chromium --headless=new --remote-debugging-port=9344 --user-data-dir=/tmp/thumbs-profile about:blank &
//   node scripts/thumbs.mjs [http://localhost:4799] [id ...]
// LANGS=es node scripts/thumbs.mjs makes one language only.
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const BASE = (process.argv[2] || "http://localhost:4799").replace(/\/$/, "");
const ONLY = process.argv.slice(3);
const PORT = Number(process.env.CDP_PORT || 9344);
const OUT = fileURLToPath(new URL("../app/public/thumbs/", import.meta.url));
const WIDTH = 360; // pixels across
const LANGS = (process.env.LANGS || "he,en,es").split(",");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tab = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (pending.has(m.id)) pending.get(m.id)(m), pending.delete(m.id);
};
await new Promise((r) => (ws.onopen = r));
const send = (method, params = {}) => new Promise((r) => (pending.set(++id, r), ws.send(JSON.stringify({ id, method, params }))));
const ev = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.result?.value;

await send("Emulation.setDeviceMetricsOverride", { width: 2000, height: 1300, deviceScaleFactor: 2, mobile: false });
await send("Page.navigate", { url: `${BASE}/studio.html` });
await sleep(2500);
const ids = ONLY.length ? ONLY : await ev(`import("/src/challenges.js").then((m) => m.CHALLENGES.filter((c) => c.component).map((c) => c.id))`);

for (const lang of LANGS) {
  mkdirSync(`${OUT}${lang}`, { recursive: true });
  for (const cid of ids) {
    // Defaults: nothing saved, the studio's own theme and language.
    await ev(`localStorage.clear(); localStorage.setItem("outdoorescape.lang", ${JSON.stringify(lang)}); true`);
    await send("Page.navigate", { url: `${BASE}/studio.html?t=${Date.now()}#/${cid}` });
    let rect = null;
    for (let k = 0; k < 30 && !rect; k++) {
      await sleep(300);
      rect = await ev(`(() => {
        if (!document.getElementById("thumb-style"))
          document.head.append(Object.assign(document.createElement("style"), { id: "thumb-style", textContent: ".topbar, .impose-preview, .toasts, .pages-bar { display: none !important; }" }));
        const s = document.querySelector(".pages .sheet");
        if (!s) return null;
        s.scrollIntoView({ block: "start" });
        const r = s.getBoundingClientRect();
        return r.width > 50 ? { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: Math.min(r.height, r.width * 1.5) } : null;
      })()`);
    }
    if (!rect) {
      console.error(`${lang} ${cid}: no page`);
      continue;
    }
    await sleep(Number(process.env.WAIT || 900)); // fonts, pictures and measuring
    // Measured in the window, just before the picture, with the page at its top.
    rect = await ev(`(() => { const s = document.querySelector(".pages .sheet"); s.scrollIntoView({ block: "start" }); const r = s.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: Math.min(r.height, r.width * 1.5) }; })()`);
    const shot = await send("Page.captureScreenshot", {
      format: "webp",
      quality: 78,
      clip: { ...rect, scale: WIDTH / rect.width / 2 },
    });
    writeFileSync(`${OUT}${lang}/${cid}.webp`, Buffer.from(shot.result.data, "base64"));
    console.log(lang, cid);
  }
}
await send("Target.closeTarget", { targetId: tab.id });
process.exit(0);
