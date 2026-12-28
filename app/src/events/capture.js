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
  // At their printed size: never the zoom the studio shows its pages at
  // (styles/tool.css), which fits them on a phone or is the one chosen.
  host.style.setProperty("--page-zoom", "1");
  document.body.append(host);
  const app = createApp({ render: () => h(component, { settingsKey, ...props }) });
  app.provide("stationTag", "");
  for (const [key, value] of Object.entries(provides)) app.provide(key, value);
  app.mount(host);
  try {
    const find = () => [...host.querySelectorAll(roles.map((r) => `.sheet[data-role="${r}"]`).join(","))];
    let sheets = [];
    for (let t = 0; t < 120 && !sheets.length; t++) {
      await sleep(50);
      sheets = find();
    }
    if (!sheets.length) return [];
    await sleep(400); // fonts and measuring settle
    await document.fonts?.ready;
    return find().map((el) => {
      const r = el.getBoundingClientRect();
      const sheet = { html: clean(printedHtml(el)), w: Math.round(r.width), h: Math.round(r.height), ...(el.dataset.film ? { film: true } : {}) };
      const figs = figuresOf(el);
      if (Object.keys(figs).length) sheet.figs = figs;
      return roles.length > 1 ? { ...sheet, role: el.dataset.role } : sheet;
    });
  } finally {
    app.unmount();
    host.remove();
  }
}

/**
 * A sheet's markup as it prints: without the marks the editor shows only on
 * screen and never prints (style.css), such as the grille's highlighted or
 * touching windows, which would show the players where the windows are.
 */
export function printedHtml(el) {
  const copy = el.cloneNode(true);
  if (el.closest(".screen-highlight-only")) copy.querySelectorAll(".hl-mark").forEach((n) => n.remove());
  return copy.outerHTML;
}

/**
 * The drawings a sheet marks for the phone's card (data-fig="name"), each as
 * { html, w, h }: a board, a picture, a net… shown on its own on the phone
 * (tools/phoneCards.js). A name used twice: the first.
 */
export function figuresOf(sheet) {
  const out = {};
  for (const el of sheet.querySelectorAll("[data-fig]")) {
    const name = el.dataset.fig;
    if (!name || out[name]) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    out[name] = { html: clean(el.outerHTML), w: Math.round(r.width), h: Math.round(r.height) };
  }
  return out;
}

/** Only markup: no scripts or event handlers (the phone shows it without scripts anyway). */
export function clean(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");
}

/**
 * The styles the sheets need: every rule on the page that may touch a sheet.
 * The fonts go inside, as data: addresses, since the phone shows the copies
 * where nothing else may be loaded (and they must look the same offline).
 * Only their Hebrew and Latin parts, to keep the game small.
 */
export async function sheetStyles(doc = document) {
  const out = [];
  for (const sheet of doc.styleSheets) {
    let rules;
    try {
      rules = sheet.cssRules;
    } catch {
      continue; // another site's stylesheet
    }
    for (const rule of rules) {
      const text = rule.cssText;
      if (!/^@font-face/i.test(text)) out.push(text);
      else if (keepFace(text)) out.push(await inlineFonts(text, sheet.href || doc.baseURI));
    }
  }
  return out.join("\n");
}

/** A font face the sheets need: the Hebrew or Latin letters (not Cyrillic, Greek, Latin's extras...). */
export function keepFace(text) {
  return [...text.matchAll(/url\(\s*["']?([^"')]+)/g)].some((m) => /-(hebrew|latin)-\d/.test(m[1]));
}

const fontCache = new Map();

/**
 * A @font-face rule with its font as a data: address: the woff2 file only
 * (every browser that plays the game reads it). Left as it is if the file
 * can't be had.
 */
export async function inlineFonts(text, base, get = fetch) {
  const srcs = [...text.matchAll(/url\(\s*(["']?)([^"')]+)\1\s*\)/g)].map((m) => m[2]);
  const src = srcs.find((u) => /\.woff2(\?|#|$)/.test(u)) || srcs[0];
  if (!src || src.startsWith("data:")) return text;
  let href;
  try {
    href = new URL(src, base).href;
  } catch {
    return text;
  }
  if (!fontCache.has(href)) fontCache.set(href, fontData(href, get));
  const data = await fontCache.get(href);
  if (!data) return text;
  const format = data.startsWith("data:font/woff2") ? "woff2" : data.startsWith("data:font/woff") ? "woff" : "truetype";
  return text.replace(/src\s*:[^;}]*/i, `src: url("${data}") format("${format}")`);
}

async function fontData(href, get) {
  try {
    const res = await get(href);
    if (!res.ok) return "";
    const bytes = new Uint8Array(await res.arrayBuffer());
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const path = href.split(/[?#]/)[0];
    const type = path.endsWith(".woff2") ? "font/woff2" : path.endsWith(".woff") ? "font/woff" : "font/ttf";
    return `data:${type};base64,${btoa(bin)}`;
  } catch {
    return "";
  }
}
