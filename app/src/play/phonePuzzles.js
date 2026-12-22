// Printed challenges that become things to handle on the phone, when the
// organisers choose it in the challenge ("phone"): two transparencies to
// slide over each other, and a scytale strip to wind on a rod. What the phone
// gets is only what it needs to draw them.
import { planScytale } from "../tools/scytale/scytale.js";

// The message's picture for two transparencies, sized so its letters stay
// about LETTER pixels tall on a phone: a longer message makes a taller
// picture, not smaller letters.
const LETTER = 9;
const MIN_COLS = 50;

/** { cols, rows } of the message's picture. */
export function overlaySize(text) {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  const longest = Math.max(1, ...words.map((w) => [...w].length));
  const cols = Math.max(MIN_COLS, Math.ceil((longest * LETTER * 0.62) / 0.9));
  const perLine = Math.max(longest, Math.floor((cols * 0.9) / (LETTER * 0.62)));
  let lines = 0;
  let cur = 0;
  for (const w of words) {
    const n = [...w].length;
    if (cur && cur + 1 + n <= perLine) cur += 1 + n;
    else {
      lines++;
      cur = n;
    }
  }
  return { cols, rows: Math.min(90, Math.ceil((Math.max(1, lines) * LETTER * 1.15) / 0.9) + 1) };
}

/** Rows of booleans → "w,h,<base64url of the bits>" (row by row, 8 to a byte). */
export function packBits(rows) {
  const h = rows.length;
  const w = rows[0]?.length || 0;
  const bytes = new Uint8Array(Math.ceil((w * h) / 8));
  let k = 0;
  for (const row of rows)
    for (let x = 0; x < w; x++, k++) if (row[x]) bytes[k >> 3] |= 1 << (7 - (k & 7));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return `${w},${h},${btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}

/** packBits' text back to rows of booleans, or null. */
export function unpackBits(text) {
  const m = /^(\d+),(\d+),([\w-]*)$/.exec(String(text || ""));
  if (!m) return null;
  const w = +m[1];
  const h = +m[2];
  const bin = atob(m[3].replace(/-/g, "+").replace(/_/g, "/"));
  if (bin.length < Math.ceil((w * h) / 8)) return null;
  const rows = [];
  let k = 0;
  for (let y = 0; y < h; y++) {
    const row = [];
    for (let x = 0; x < w; x++, k++) row.push(!!(bin.charCodeAt(k >> 3) & (1 << (7 - (k & 7)))));
    rows.push(row);
  }
  return rows;
}

const rtlOf = (text) => (text.match(/[֐-׿]/g) || []).length >= (text.match(/[A-Za-z]/g) || []).length;

/**
 * Two transparencies on the phone, or null: { m } the message's picture
 * (packBits). The phone makes the two sheets of noise from it.
 * raster(text, cols, rows, { rtl }) draws the text (the browser's canvas).
 */
export async function overlayOf(st, settingsOf, raster) {
  if (st.type !== "overlay" || !raster) return null;
  const set = settingsOf(st) || {};
  if (!set.phone) return null; // chosen in the challenge: otherwise its printed pages
  const text = String(set.message || "").trim();
  if (!text) return null;
  try {
    const { cols, rows } = overlaySize(text);
    return { m: packBits(await raster(text, cols, rows, { rtl: rtlOf(text) })) };
  } catch {
    return null; // no canvas here: the phone shows the printed sheets instead
  }
}

/** A scytale strip on the phone, or null: { s: the strip's letters in order, r: right to left }. */
export function scytaleOf(st, settingsOf) {
  if (st.type !== "scytale") return null;
  const s = settingsOf(st) || {};
  if (!s.phone) return null;
  const plan = planScytale({
    rodD: 30,
    stripW: 12,
    fontPt: 14,
    ...s,
    lettersPerTurn: s.perTurnAuto === false ? s.lettersPerTurn : 0,
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
  });
  if (plan.problems.some((p) => p.level === "error")) return null;
  return { s: plan.strip.map((c) => c.char).join(""), r: plan.rtl ? 1 : 0 };
}

/**
 * The strip wound on a rod with k letters to a turn: rows[r] is what row r
 * reads along the rod (turn by turn).
 */
export function windStrip(letters, k) {
  const list = [...letters];
  const turns = Math.ceil(list.length / k);
  return Array.from({ length: k }, (_, r) => Array.from({ length: turns }, (_, t) => list[t * k + r] ?? ""));
}
