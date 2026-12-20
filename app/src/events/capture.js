// Copies of a station's printed puzzle pages, for the phone game. The
// station's tool is rendered off screen, as the thumbnails do, its puzzle
// sheets copied as HTML, and the tool taken away again. The page's styles go
// with them, so the copies look as printed.
import { createApp, h } from "vue";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The puzzle sheets of one station: [{ html, w, h }] (w and h in CSS px). */
export async function captureSheets(component, settingsKey) {
  const host = document.createElement("div");
  host.className = "capture-host no-impose";
  host.setAttribute("aria-hidden", "true");
  Object.assign(host.style, { position: "fixed", left: "-12000px", top: "0", width: "1400px", visibility: "hidden", pointerEvents: "none" });
  document.body.append(host);
  const app = createApp({ render: () => h(component, { settingsKey }) });
  app.provide("stationTag", "");
  app.mount(host);
  try {
    const find = () => [...host.querySelectorAll('.sheet[data-role="puzzle"]')];
    let sheets = [];
    for (let t = 0; t < 40 && !sheets.length; t++) {
      await sleep(150);
      sheets = find();
    }
    if (!sheets.length) return [];
    await sleep(400); // fonts and measuring settle
    return find().map((el) => {
      const r = el.getBoundingClientRect();
      return { html: clean(el.outerHTML), w: Math.round(r.width), h: Math.round(r.height) };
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
