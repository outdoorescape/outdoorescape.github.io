// Camera grille: a poster of big letters in a square grid, with a black
// square at each corner. Most letters are filler; the answer's letters sit in
// a few cells, in reading order. The phone shows its camera with a dark mask
// on top that has windows only over those cells: the players line up the
// mask's corner frames with the poster's corner squares and read the answer.
// No paper grille to cut: the mask is in the phone (or, optionally, printed).
import { alphabetOf, foldAccents } from "../../alphabets.js";

export const MIN_SIZE = 5;
export const MAX_SIZE = 9;
export const MAX_LETTERS = 30;
// The example message a new station starts with (the editor shows it, the
// poster prints it, and the phone's mask uses it until it's changed).
export const DEFAULT_MESSAGE = { he: "מתחת לספסל", en: "Under the bench", es: "Bajo el banco" };
// In cells: the white margin around the grid, and the corner squares in it.
export const MARGIN = 0.7;
export const MARK = 0.55;

const HEBREW = [...alphabetOf("he")];
const LATIN = [...alphabetOf("en")];
const SPANISH = [...alphabetOf("es")];
const DIGITS = [..."0123456789"];

function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The letters of the answer, in order: spaces and punctuation are left out,
 * accents come off ("canción" → CANCION), Ñ stays a letter of its own.
 */
export function lettersOf(text) {
  return [...foldAccents(text).toUpperCase()].filter((c) => /[\u05d0-\u05eaA-ZÑ0-9]/.test(c));
}

export const isRtl = (text) =>
  (String(text).match(/[\u05d0-\u05ea]/g) || []).length >= (String(text).match(/[A-Za-z\u00C0-\u024F]/g) || []).length;

/** The smallest grid that hides n letters among at least as many again. */
export function autoSize(n) {
  for (let s = MIN_SIZE; s <= MAX_SIZE; s++) if (s * s >= n * 2.2) return s;
  return MAX_SIZE;
}

/** Cells (index = row * size + column from the left) sorted in reading order. */
export function readingOrder(cells, size, rtl) {
  return [...cells].sort((a, b) => {
    const ra = Math.floor(a / size);
    const rb = Math.floor(b / size);
    if (ra !== rb) return ra - rb;
    return rtl ? (b % size) - (a % size) : (a % size) - (b % size);
  });
}

/**
 * { problems, text, letters, rtl, size, grid, windows } where grid[k] is the
 * letter printed in cell k, and windows are the answer's cells in reading
 * order (windows[j] holds letters[j]).
 */
export function planCamGrille({ message = "", size = "auto", seed = 1, lang = "" } = {}) {
  const text = String(message).trim();
  const letters = lettersOf(text);
  if (!letters.length) return { problems: [{ level: "error", code: "cg-empty" }] };
  if (letters.length > MAX_LETTERS) return { problems: [{ level: "error", code: "cg-long", max: MAX_LETTERS }] };
  const asked = parseInt(size, 10);
  const n = asked >= MIN_SIZE && asked <= MAX_SIZE ? asked : autoSize(letters.length);
  if (n * n < letters.length * 2) return { problems: [{ level: "error", code: "cg-small", size: n, need: autoSize(letters.length) }] };

  const rtl = isRtl(text);
  const rng = mulberry32(Math.max(1, parseInt(seed, 10) || 1) * 7919);
  // Spread the windows: one random cell in each of `letters` even stretches
  // of the grid in reading order, so they never bunch up in one corner.
  const order = readingOrder([...Array(n * n).keys()], n, rtl);
  const chosen = [];
  const span = order.length / letters.length;
  for (let j = 0; j < letters.length; j++) {
    const from = Math.floor(j * span);
    const to = Math.max(from + 1, Math.floor((j + 1) * span));
    chosen.push(order[from + Math.floor(rng() * (to - from))]);
  }
  const windows = readingOrder(chosen, n, rtl);

  // Spanish filler (with Ñ) for a Spanish answer: one with Ñ, or the sheet's language.
  const latin = lang === "es" || letters.includes("Ñ") ? SPANISH : LATIN;
  const abc = letters.some((c) => /[\u05d0-\u05ea]/.test(c)) ? HEBREW : letters.some((c) => /[A-ZÑ]/.test(c)) ? latin : DIGITS;
  // Filler favours the answer's own letters a little, so they don't stand out.
  const pool = [...abc, ...letters.filter((c) => !/[ךםןףץ]/.test(c))];
  const grid = Array.from({ length: n * n }, () => pool[Math.floor(rng() * pool.length)]);
  windows.forEach((k, j) => (grid[k] = letters[j]));
  return { problems: [], text, letters, rtl, size: n, grid, windows };
}

/** What the phone needs to draw the mask: { k: "g", n, w }. */
export const phoneMask = (plan) => ({ k: "g", n: plan.size, w: plan.windows });
