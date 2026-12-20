// Seal an organisers' page: encrypt it with a passphrase so the public site
// (and its public repository) only ever hold the encrypted copy.
//
//   SEAL_PASS='the passphrase' node scripts/seal.mjs private/timna-parents.src.html app/public/games/timna-parents.html "Title"
//
// The page opens in the browser after the passphrase is typed (AES-GCM, key
// from PBKDF2-SHA256). Keep the source file outside the repository (private/).
import { readFileSync, writeFileSync } from "node:fs";
import { webcrypto as crypto } from "node:crypto";

const [, , src, out, title = "Organisers"] = process.argv;
const pass = process.env.SEAL_PASS;
if (!src || !out || !pass) {
  console.error("usage: SEAL_PASS=... node scripts/seal.mjs <source.html> <out.html> [title]");
  process.exit(1);
}

const ITER = 310000;
const enc = new TextEncoder();
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey("raw", enc.encode(pass.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: ITER, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(readFileSync(src, "utf8"))));
const b64 = (u) => Buffer.from(u).toString("base64");
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

writeFileSync(
  out,
  `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<title>${esc(title)}</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f2e8d9; color: #1c1917; font-family: system-ui, "Segoe UI", Arial, sans-serif; }
  form { background: #fbf7f0; border: 1px solid #d9ccb9; border-radius: 14px; padding: 28px; width: min(380px, 90vw); box-shadow: 0 10px 30px rgba(28, 25, 23, 0.12); }
  h1 { font-size: 20px; margin: 0 0 6px; }
  p { color: #5c5349; font-size: 14px; margin: 0 0 18px; line-height: 1.5; }
  input[type=password] { width: 100%; box-sizing: border-box; padding: 10px 12px; font: inherit; border: 1px solid #c9b9a3; border-radius: 8px; }
  label { display: flex; gap: 6px; align-items: center; font-size: 13px; color: #5c5349; margin: 10px 0 16px; }
  button { width: 100%; padding: 11px; border: 0; border-radius: 8px; background: #c4532b; color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
  .err { color: #c62828; min-height: 1.4em; margin: 10px 0 0; }
</style>
</head>
<body>
<form id="f">
  <h1>🔐 ${esc(title)}</h1>
  <p>הדף הזה למארגנים בלבד: יש בו את כל הפתרונות והקודים. הקלידו את סיסמת המארגנים.<br /><span dir="ltr">Organisers only: it holds every answer. Enter the organisers' passphrase.</span></p>
  <input id="p" type="password" autocomplete="current-password" autofocus aria-label="passphrase" />
  <label><input id="r" type="checkbox" /> לזכור במכשיר הזה · Remember on this device</label>
  <button>פתיחה · Open</button>
  <p class="err" id="e"></p>
</form>
<script>
const SEALED = { iter: ${ITER}, salt: "${b64(salt)}", iv: "${b64(iv)}", data: "${b64(data)}" };
const KEY = "outdoorescape.seal." + location.pathname;
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function open(pass) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: bytes(SEALED.salt), iterations: SEALED.iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  const html = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(SEALED.iv) }, key, bytes(SEALED.data)));
  document.open();
  document.write(html);
  document.close();
}
const saved = localStorage.getItem(KEY);
if (saved) open(saved).catch(() => localStorage.removeItem(KEY));
document.getElementById("f").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const pass = document.getElementById("p").value;
  document.getElementById("e").textContent = "…";
  try {
    if (document.getElementById("r").checked) localStorage.setItem(KEY, pass);
    await open(pass);
  } catch {
    localStorage.removeItem(KEY);
    document.getElementById("e").textContent = "סיסמה שגויה · Wrong passphrase";
  }
});
</script>
</body>
</html>
`,
);
console.log(`sealed ${src} → ${out}`);
