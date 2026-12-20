// Sealing an organisers' page: the page is encrypted with a passphrase
// (AES-GCM, key from PBKDF2-SHA256) and wrapped in a small page that asks for
// the passphrase and opens it in the browser. Used by the studio's game-page
// builder and by scripts/seal.mjs; runs in browsers and in Node.

export const ITER = 310000;

const enc = new TextEncoder();
const subtle = () => globalThis.crypto.subtle;

function toBase64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
const fromBase64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

async function keyFor(pass, salt, iter, use) {
  const base = await subtle().importKey("raw", enc.encode(pass.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  return subtle().deriveKey({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, [use]);
}

/** Encrypt `html`; returns { iter, salt, iv, data } as base64 strings. */
export async function seal(html, pass, iter = ITER) {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFor(pass, salt, iter, "encrypt");
  const data = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv }, key, enc.encode(html)));
  return { iter, salt: toBase64(salt), iv: toBase64(iv), data: toBase64(data) };
}

/** The reverse of seal(); throws on a wrong passphrase. */
export async function unseal(sealed, pass) {
  const key = await keyFor(pass, fromBase64(sealed.salt), sealed.iter, "decrypt");
  const plain = await subtle().decrypt({ name: "AES-GCM", iv: fromBase64(sealed.iv) }, key, fromBase64(sealed.data));
  return new TextDecoder().decode(plain);
}

/** A whole sealed page: the passphrase form plus the encrypted `html`. */
export async function sealedPage(html, pass, title = "Organisers", { iter = ITER } = {}) {
  const sealed = await seal(html, pass, iter);
  return `<!DOCTYPE html>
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
const SEALED = { iter: ${sealed.iter}, salt: "${sealed.salt}", iv: "${sealed.iv}", data: "${sealed.data}" };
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
`;
}

/** Read the sealed data back out of a sealed page (for tests and checks). */
export function sealedDataOf(page) {
  const m = page.match(/const SEALED = \{ iter: (\d+), salt: "([^"]+)", iv: "([^"]+)", data: "([^"]+)" \}/);
  return m && { iter: +m[1], salt: m[2], iv: m[3], data: m[4] };
}
