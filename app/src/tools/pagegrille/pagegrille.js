// A grille over a real printed page (a newspaper, a book, a brochure): the
// organisers photograph the page, mark the corners of its text block and give
// its real size; the photo is straightened and read letter by letter (with
// where each letter sits, in mm). The message's letters are picked from the
// page in reading order, and a card with windows over them prints at true
// size, to lay on the real page.

import { PAPER, sheetGeometry } from "../../print/paper.js";
import { foldAccents } from "../../alphabets.js";

// --- Straightening the photo ---------------------------------------------

/** Four points as [top-left, top-right, bottom-right, bottom-left]. */
export function orderCorners(pts) {
  const bySum = [...pts].sort((a, b) => a.x + a.y - (b.x + b.y));
  const byDiff = [...pts].sort((a, b) => a.x - a.y - (b.x - b.y));
  return [bySum[0], byDiff[3], bySum[3], byDiff[0]];
}

/** Solve A·x = b (n×n) by Gaussian elimination with pivoting. */
function solve(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

/** The projective map taking four points (from) onto four others (to): [a..h]. */
export function homography(from, to) {
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = from[i];
    const { x: u, y: v } = to[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  return solve(A, b);
}

export function mapPoint(H, x, y) {
  const w = H[6] * x + H[7] * y + 1;
  return { x: (H[0] * x + H[1] * y + H[2]) / w, y: (H[3] * x + H[4] * y + H[5]) / w };
}

/**
 * The quad (corners, in the source's pixels) straightened into a w × h
 * rectangle: RGBA pixels, sampled bilinearly. src = { data, width, height }.
 */
export function warp(src, corners, w, h) {
  const [tl, tr, br, bl] = orderCorners(corners);
  const H = homography(
    [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }],
    [tl, tr, br, bl],
  );
  const out = new Uint8ClampedArray(w * h * 4);
  const { data, width: W, height: Hh } = src;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = mapPoint(H, x + 0.5, y + 0.5);
      const sx = Math.min(W - 1.001, Math.max(0, p.x - 0.5));
      const sy = Math.min(Hh - 1.001, Math.max(0, p.y - 0.5));
      const x0 = sx | 0;
      const y0 = sy | 0;
      const fx = sx - x0;
      const fy = sy - y0;
      const i00 = (y0 * W + x0) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + W * 4;
      const i11 = i01 + 4;
      const o = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const top = data[i00 + c] * (1 - fx) + data[i10 + c] * fx;
        const bot = data[i01 + c] * (1 - fx) + data[i11 + c] * fx;
        out[o + c] = top * (1 - fy) + bot * fy;
      }
      out[o + 3] = 255;
    }
  }
  return out;
}

/** Pixels a millimetre for the straightened page: sharp enough to read, not too many pixels. */
export function readScale(widthMm, heightMm, maxPixels = 3.2e6) {
  return Math.min(12, Math.sqrt(maxPixels / (widthMm * heightMm)));
}

// --- The letters on the page ---------------------------------------------

const FINALS = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };
const LETTER = /[\p{L}\p{N}]/u;

/** A letter as compared with the message's: final letters and case folded when asked; accents always (á → a, Ñ kept). */
export function fold(ch, { finals = true, caseFold = true } = {}) {
  let c = ch;
  if (finals && FINALS[c]) c = FINALS[c];
  if (c >= "\u00C0" && c <= "\u024F") c = foldAccents(c);
  if (caseFold) c = c.toLowerCase();
  return c;
}

/** The message's letters (spaces and marks dropped), folded. */
export function messageLetters(message, opts) {
  return [...String(message || "")].filter((c) => LETTER.test(c)).map((c) => fold(c, opts));
}

export const isRtl = (text) => /[\u0590-\u05FF]/.test(text);

/**
 * The page's letters in reading order: line by line from the top, and along
 * each line right to left (Hebrew) or left to right. Each symbol:
 * { t, x, y, w, h (mm), line, c (confidence 0–100) }. Letters read with
 * little confidence, or not letters at all, aren't used.
 */
export function readingOrder(symbols, { rtl = true, minConfidence = 60 } = {}) {
  return symbols
    .map((s, id) => ({ ...s, id }))
    .filter((s) => s.t && LETTER.test(s.t) && [...s.t].length === 1 && (s.c ?? 100) >= minConfidence && s.w > 0 && s.h > 0)
    .sort((a, b) => a.line - b.line || (rtl ? b.x + b.w / 2 - (a.x + a.w / 2) : a.x + a.w / 2 - (b.x + b.w / 2)));
}

/**
 * The message's letters picked from the page, in reading order. First, for
 * each letter, the latest place it can come from and still leave room for
 * the letters after it; then each is picked between the last one and that
 * limit, as near as it can to its share of the way through the page (spread)
 * or as early as it can. skip: symbol ids not to use (misread ones).
 * Returns { picks: [symbol], missing: [{ ch, at }] } (the letters the page
 * can't give in order).
 */
export function pickLetters(ordered, message, { finals = true, caseFold = true, spread = true, seed = 1, skip = [] } = {}) {
  const opts = { finals, caseFold };
  const want = messageLetters(message, opts);
  const skipped = new Set(skip);
  const pool = ordered.filter((s) => !skipped.has(s.id));
  const letters = pool.map((s) => fold(s.t, opts));
  const n = pool.length;
  const m = want.length;
  // The latest place for each letter, from the end.
  const latest = new Array(m).fill(-1);
  let next = n;
  for (let i = m - 1; i >= 0; i--) {
    let k = next - 1;
    while (k >= 0 && letters[k] !== want[i]) k--;
    if (k >= 0) {
      latest[i] = k;
      next = k;
    }
  }
  // A different seed moves each letter's target a little, for another choice of windows.
  const jitter = (i) => (((seed * 9301 + i * 49297) % 233280) / 233280 - 0.5) * 0.8;
  const picks = [];
  const missing = [];
  let from = 0;
  want.forEach((ch, i) => {
    if (latest[i] < from) {
      missing.push({ ch, at: i });
      return;
    }
    const target = spread ? ((i + 0.5 + (seed > 1 ? jitter(i) : 0)) * n) / m : from;
    let best = -1;
    for (let k = from; k <= latest[i]; k++) {
      if (letters[k] !== ch) continue;
      if (best < 0 || Math.abs(k - target) < Math.abs(best - target)) best = k;
      if (!spread) break;
    }
    picks.push(pool[best]);
    from = best + 1;
  });
  return { picks, missing };
}

/** A window over a letter, in mm, a little larger than the letter. */
export function windowOf(sym, pad = 0.5) {
  return { x: sym.x - pad, y: sym.y - pad, w: sym.w + 2 * pad, h: sym.h + 2 * pad };
}

// --- The card ------------------------------------------------------------

// Under the page's frame: the instructions and a ruler to check the print's scale.
export const BELOW = 16;

/**
 * The smallest paper (A6, A5, A4; portrait or landscape) whose safe frame
 * holds the text block at true size with the line below it; null when even
 * A4 is too small.
 */
export function paperFor(widthMm, heightMm, below = BELOW) {
  const options = [];
  for (const paper of ["A6", "A5", "A4"]) {
    if (!PAPER[paper]) continue;
    for (const landscape of [false, true]) options.push(sheetGeometry(paper, landscape));
  }
  return options.find((g) => widthMm <= g.frameW - 2 && heightMm + below <= g.frameH - 2) || null;
}
