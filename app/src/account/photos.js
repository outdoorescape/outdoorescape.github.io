// Photos in challenges (a map, a jigsaw, a close-up…). A photo is made
// smaller as it's chosen (PHOTO_SIDE on its long side, as JPEG), so it fits
// in the browser and prints sharp on A4. In the account, and in published
// games, it's kept on the server apart from the event, for a month
// (server/src/photos.js): the event holds only its id, and a published game
// links to it instead of carrying it, unless the organisers choose otherwise.
import { endpoint } from "./api.js";
import { account } from "./account.js";

export const PHOTO_SIDE = 2000;
export const PHOTO_DAYS = 30;
const QUALITY = 0.85;
const SENT = "outdoorescape.photos"; // id → when the server's copy expires

/** A chosen file as a smaller JPEG (data URL). PNGs with see-through parts stay PNG. */
export function shrinkPhoto(file, side = PHOTO_SIDE) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
      const ctx = canvas.getContext("2d");
      const png = file.type === "image/png";
      if (!png) {
        ctx.fillStyle = "#fff"; // a JPEG has no see-through parts
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const out = png ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", QUALITY);
      // A small PNG drawing can be smaller kept as it is.
      resolve(png && out.length > 1.5 * 1024 * 1024 ? canvas.toDataURL("image/jpeg", QUALITY) : out);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("not-a-photo"));
    };
    img.src = url;
  });
}

export const isPhoto = (s) => typeof s === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(s);

function bytesOf(dataUrl) {
  const bin = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
/** The photo's id, as the server names it: its content's hash. */
export async function photoId(dataUrl) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytesOf(dataUrl)));
  return [...digest.slice(0, 20)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export const photoUrl = (id, server = endpoint().server) => `${server}/photos/${id}`;

function sentList() {
  try {
    return JSON.parse(localStorage.getItem(SENT)) || {};
  } catch {
    return {};
  }
}

/**
 * Put a photo on the server (if it isn't there for at least `days` more).
 * Returns { id, expires }. Needs someone signed in.
 */
export async function sendPhoto(dataUrl, { days = 1, server = endpoint().server, fetcher = endpoint().fetcher, now = Date.now() } = {}) {
  const id = await photoId(dataUrl);
  const sent = sentList();
  if (sent[id] > now + days * 24 * 3600 * 1000) return { id, expires: sent[id] };
  if (!account.token) throw Object.assign(new Error("signed-out"), { code: "signed-out" });
  let res;
  try {
    res = await fetcher(`${server}/photos`, { method: "POST", headers: { Authorization: `Bearer ${account.token}`, "Content-Type": dataUrl.slice(5, dataUrl.indexOf(";")) }, body: bytesOf(dataUrl) });
  } catch {
    throw Object.assign(new Error("offline"), { code: "offline", status: 0 });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "server"), { code: data.error || "server", status: res.status });
  // Old ones out of the list as they go.
  for (const [k, v] of Object.entries(sent)) if (v < now) delete sent[k];
  sent[data.id] = data.expires;
  try {
    localStorage.setItem(SENT, JSON.stringify(sent));
  } catch {
    // only means sending it again next time
  }
  return data;
}

/** A photo from the server as a data URL, or null once its month is up. */
export async function fetchPhoto(id, { server = endpoint().server, fetcher = endpoint().fetcher } = {}) {
  let res;
  try {
    res = await fetcher(photoUrl(id, server), { method: "GET" });
  } catch {
    return null;
  }
  if (!res.ok) return null;
  const type = (res.headers.get("Content-Type") || "").split(";")[0];
  if (!/^image\/(jpeg|png|webp)$/.test(type)) return null;
  const bytes = new Uint8Array(await res.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${type};base64,${btoa(bin)}`;
}

// A photo inside a page's markup: a raster data: address of some size (icons
// and drawings are small, and stay).
const IN_HTML = /data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]{20000,}/g;

/**
 * Pages (strings of HTML) with their photos put on the server and linked to,
 * instead of carried inside. Returns { texts, count }. Several pages share
 * each photo once.
 */
export async function linkPhotos(texts, opts = {}) {
  const found = new Set();
  for (const t of texts) for (const m of String(t).matchAll(IN_HTML)) found.add(m[0]);
  const links = new Map();
  for (const data of found) links.set(data, photoUrl((await sendPhoto(data, { days: 0, ...opts })).id, opts.server));
  const swap = (t) => String(t).replace(IN_HTML, (m) => links.get(m) || m);
  return { texts: texts.map(swap), count: found.size };
}
export const hasPhotos = (text) => new RegExp(IN_HTML.source).test(String(text));
