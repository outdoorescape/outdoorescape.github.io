// Copies of a station's printed puzzle pages, for the phone game. The
// station's tool is rendered off screen, as the thumbnails do, its puzzle
// sheets copied as HTML, and the tool taken away again. The page's styles go
// with them, so the copies look as printed.
import { createApp, h } from "vue";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * The puzzle sheets of one station: [{ html, w, h }] (w and h in CSS px).
 * With roles ["puzzle", "key"], the answer keys come too, each marked { role }.
 * props: more for the component (the event, for the game's own sheets).
 */
export async function captureSheets(component, settingsKey, roles = ["puzzle"], props = {}, provides = {}) {
  const host = document.createElement("div");
  host.className = "capture-host no-impose";
  host.setAttribute("aria-hidden", "true");
  Object.assign(host.style, { position: "fixed", left: "-12000px", top: "0", width: "1400px", visibility: "hidden", pointerEvents: "none" });
  document.body.append(host);
  const app = createApp({ render: () => h(component, { settingsKey, ...props }) });
  app.provide("stationTag", "");
  for (const [key, value] of Object.entries(provides)) app.provide(key, value);
  app.mount(host);
  try {
    const find = () => [...host.querySelectorAll(roles.map((r) => `.sheet[data-role="${r}"]`).join(","))];
    let sheets = [];
    for (let t = 0; t < 40 && !sheets.length; t++) {
      await sleep(150);
      sheets = find();
    }
    if (!sheets.length) return [];
    await sleep(400); // fonts and measuring settle
    return find().map((el) => {
      const r = el.getBoundingClientRect();
      const sheet = { html: clean(el.outerHTML), w: Math.round(r.width), h: Math.round(r.height) };
      return roles.length > 1 ? { ...sheet, role: el.dataset.role } : sheet;
    });
  } finally {
    app.unmount();
    host.remove();
  }
}

/** Only markup: no scripts or event handlers (the phone shows it without scripts anyway). */
export function clean(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");
}

/** The styles the sheets need: every rule on the page that may touch a sheet. */
export function sheetStyles(doc = document) {
  const out = [];
  for (const sheet of doc.styleSheets) {
    let rules;
    try {
      rules = sheet.cssRules;
    } catch {
      continue; // another site's stylesheet
    }
    for (const rule of rules) out.push(rule.cssText);
  }
  return out.join("\n");
}
