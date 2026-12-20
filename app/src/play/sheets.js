// The document a station's puzzle pages are shown in, on the phone. It runs
// in a sandboxed frame; its policy allows inline styles and pictures only,
// plus one script (by nonce) that prints when the page asks it to.

const nonce = () => [...globalThis.crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");

export function sheetDoc(sheets, css, dir, gap = 16) {
  const n = nonce();
  const policy = `default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; script-src 'nonce-${n}'`;
  const safeCss = String(css || "").replace(/<\/style/gi, "<\\/style");
  const body = sheets.map((s) => `<div class="one">${s.html}</div>`).join("");
  return `<!DOCTYPE html><html dir="${dir === "ltr" ? "ltr" : "rtl"}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<style>${safeCss}</style>
<style>
html,body{margin:0;background:transparent;}
body{padding:${gap}px;display:flex;flex-direction:column;align-items:center;gap:${gap}px;}
.one .sheet{box-shadow:0 2px 10px rgba(0,0,0,.18);}
@media print{body{padding:0;gap:0;display:block}.one .sheet{box-shadow:none;margin:0}}
</style>
<script nonce="${n}">addEventListener("message",function(e){if(e.data==="print")print();});</script>
</head><body>${body}</body></html>`;
}
