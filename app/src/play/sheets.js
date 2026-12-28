import { imposer } from "../print/imposeCore.js";
import { SERVER } from "../account/config.js";

// The document a station's puzzle pages are shown in, on the phone. It runs
// in a sandboxed frame; its policy allows inline styles and pictures only
// (in the page, or a game's photos on our server: account/photos.js), plus one
// script (by nonce) that prints when the page asks it to.

const nonce = () => [...globalThis.crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");

// Printing: the sheets go onto A4 pages (small ones sharing a page, see
// print/imposeCore.js) just for the print, then back as they were.
const PRINT_SCRIPT = `var imp=(${imposer.toString()})();
addEventListener("message",function(e){
  if(e.data!=="print")return;
  var before=document.body.innerHTML;
  var sheets=[].slice.call(document.querySelectorAll(".one .sheet")).map(function(el){return {html:el.outerHTML,w:el.offsetWidth,h:el.offsetHeight};});
  var out=imp.imposedBody(sheets,document.documentElement.dir==="rtl");
  var style=document.createElement("style");
  style.textContent=out.css+"body{padding:0!important;display:block!important}";
  document.head.append(style);
  document.body.innerHTML=out.html;
  addEventListener("afterprint",function(){document.body.innerHTML=before;style.remove();},{once:true});
  print();
});`;

// On screen the pages shrink to the frame's width (CSS zoom, inside the
// frame): a frame scaled down from outside is drawn with scrollbars and cut
// off on some phones. Printing is not zoomed.
function fitScript(sheets, gap) {
  const w = Math.max(1, ...sheets.map((s) => Number(s.w) || 0)) + 2 * gap;
  return `(function(){function fit(){document.documentElement.style.setProperty("--fit",String(Math.min(1,innerWidth/${w})));}fit();addEventListener("resize",fit);})();`;
}

/** Where a game's photos may come from: only the photos on our server. */
export const photoSource = (server = SERVER) => (/^https:\/\/[\w.-]+(:\d+)?$/.test(server) ? ` ${server}/photos/` : "");

export function sheetDoc(sheets, css, dir, gap = 16, server = SERVER) {
  const n = nonce();
  const policy = `default-src 'none'; style-src 'unsafe-inline'; img-src data:${photoSource(server)}; font-src data:; script-src 'nonce-${n}'`;
  const safeCss = String(css || "").replace(/<\/style/gi, "<\\/style");
  const body = sheets.map((s) => `<div class="one">${s.html}</div>`).join("");
  return `<!DOCTYPE html><html dir="${dir === "ltr" ? "ltr" : "rtl"}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<style>${safeCss}</style>
<style>
html,body{margin:0;background:transparent;}
body{padding:${gap}px;display:flex;flex-direction:column;align-items:center;gap:${gap}px;}
.one .sheet{box-shadow:0 2px 10px rgba(0,0,0,.18);}
@media screen{html{zoom:var(--fit,1);}}
@media print{body{padding:0;gap:0;display:block}.one .sheet{box-shadow:none;margin:0}}
</style>
<script nonce="${n}">${PRINT_SCRIPT}</script>
<script nonce="${n}">${fitScript(sheets, gap)}</script>
</head><body>${body}</body></html>`;
}

export const withoutFonts = (css) => String(css || "").replace(/@font-face\s*\{[^}]*\}/g, "");

/**
 * The document one drawing of a phone card is shown in ({ html, w, h }, see
 * events/capture.js), at `fit` of its size (the card works it out). Locked
 * down like the pages, and more: no scripts at all (the frame is sandboxed
 * without them, so it can stay in the page's process and open at once).
 */
export function figureDoc(fig, css, dir, fit = 1, server = SERVER) {
  const policy = `default-src 'none'; style-src 'unsafe-inline'; img-src data:${photoSource(server)}; font-src data:`;
  // Without the pages' fonts (most of their styles' weight): each frame would
  // read them again; a drawing's few words use the phone's own.
  const safeCss = withoutFonts(css).replace(/<\/style/gi, "<\\/style");
  const w = Math.max(1, Number(fig.w) || 1);
  const zoom = Math.max(0.05, Math.min(1, Number(fit) || 1));
  // Shrunk with a transform, which scales a drawing whatever its units (CSS
  // zoom left drawings sized in mm at full size, cut off by the frame).
  return `<!DOCTYPE html><html dir="${dir === "ltr" ? "ltr" : "rtl"}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<style>${safeCss}</style>
<style>
html,body{margin:0;background:transparent;overflow:hidden;}
.fig{position:absolute;top:0;left:50%;width:${w}px;transform:translateX(-50%) scale(${zoom});transform-origin:50% 0;}
</style>
</head><body><div class="fig">${fig.html}</div></body></html>`;
}
