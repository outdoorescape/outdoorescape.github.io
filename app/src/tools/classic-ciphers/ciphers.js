// Classic letter ciphers: Atbash, Albam, Caesar shift, letter numbers
// (A1Z26 / Hebrew positions 1–22) and gematria.
// Hebrew final forms (ך ם ן ף ץ) count as their regular letters; when a
// message is decoded, a regular כ מ נ פ צ at the end of a word goes back to
// its final form. Anything that isn't a letter passes through unchanged.
// Spanish uses its 27-letter alphabet (Ñ between N and O); its accents are
// folded away first (á → A, ü → U) and Ñ stays a letter of its own.
import { joinRows, markRow, messageWords, rowBreaks } from "../../print/rows.js";
import { ALPHABETS as LETTERS, foldAccents } from "../../alphabets.js";
import { sheetLang } from "../../i18n.js";

export const ALPHABETS = {
  he: [...LETTERS.he],
  en: [...LETTERS.en],
  es: [...LETTERS.es],
};

export const METHODS = ["atbash", "albam", "caesar", "numbers", "gematria"];
/** Methods whose codes are numbers (the rest give letters). */
export const NUMERIC = new Set(["numbers", "gematria"]);

const FINALS = { "\u05DA": "\u05DB", "\u05DD": "\u05DE", "\u05DF": "\u05E0", "\u05E3": "\u05E4", "\u05E5": "\u05E6" };
const TO_FINAL = Object.fromEntries(Object.entries(FINALS).map(([f, r]) => [r, f]));
const HEBREW_LETTER = /[\u05D0-\u05EA]/;

// Standard gematria: units, tens, hundreds.
const GEMATRIA_VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 200, 300, 400];

/**
 * "he", "es" or "en": Hebrew by which letters the text has more of; Latin text
 * is Spanish when it has Spanish letters (ñ, á, ¿ …) or the studio speaks Spanish (ui).
 */
export function detectScript(text, ui = "en") {
  const he = (text.match(/[\u05D0-\u05EA]/g) || []).length;
  const en = (text.normalize("NFD").match(/[A-Za-z]/g) || []).length;
  if (he > 0 && he >= en) return "he";
  return sheetLang(text, ui === "es" ? "es" : "en") === "es" ? "es" : "en";
}

/** The character as a letter of the alphabet (capital, regular form), or null. */
export function toLetter(ch, script) {
  const c = script === "he" ? FINALS[ch] || ch : ch.toUpperCase();
  return ALPHABETS[script].includes(c) ? c : null;
}

/**
 * The cipher as a table, in alphabet order: [{ plain, code }].
 * code is a letter for atbash/albam/caesar and a number for numbers/gematria.
 */
export function cipherTable(method, script, shift = 0) {
  const abc = ALPHABETS[script];
  const n = abc.length;
  const half = Math.floor(n / 2);
  return abc.map((plain, i) => {
    let code;
    if (method === "atbash") code = abc[n - 1 - i];
    // Albam: the first half swaps with the second. In an odd alphabet (Spanish,
    // 27 letters) the middle letter (N) stays as it is: A↔Ñ … M↔Z.
    else if (method === "albam") code = n % 2 === 0 ? abc[(i + half) % n] : i < half ? abc[i + half + 1] : i > half ? abc[i - half - 1] : plain;
    else if (method === "caesar") code = abc[(((i + shift) % n) + n) % n];
    else if (method === "gematria" && script === "he") code = GEMATRIA_VALUES[i];
    else code = i + 1; // numbers, and "gematria" in English (simple A=1…Z=26)
    return { plain, code };
  });
}

/** Gematria of a text: the sum of its Hebrew letters' values (finals as regular letters). */
export function gematria(text) {
  let sum = 0;
  for (const ch of text) {
    const c = toLetter(ch, "he");
    if (c) sum += GEMATRIA_VALUES[ALPHABETS.he.indexOf(c)];
  }
  return sum;
}

/** Regular כ מ נ פ צ at the end of a Hebrew word become final forms. */
export function applyFinals(text) {
  const chars = [...text];
  return chars
    .map((ch, i) => (TO_FINAL[ch] && !HEBREW_LETTER.test(chars[i + 1] || "") && HEBREW_LETTER.test(chars[i - 1] || "") ? TO_FINAL[ch] : ch))
    .join("");
}

function stripMarks(text, script) {
  // Niqqud, cantillation marks and Latin accents (all non-spacing marks).
  // Spanish keeps its Ñ (a letter of its own).
  if (script === "es") return foldAccents(text).replace(/[ñÑ]/g, (c) => (c === "ñ" ? "\u0001" : "\u0002")).normalize("NFD").replace(/\p{Mn}/gu, "").replace(/\u0001/g, "ñ").replace(/\u0002/g, "Ñ");
  return text.normalize("NFD").replace(/\p{Mn}/gu, "");
}

/**
 * Encode a message.
 * Returns { script, rtl, numeric, table, words, unsupported } where words is
 * [[{ plain, code, letter }]]: letter = true for a cipher letter, false for a
 * character that passes through (punctuation, digits, other scripts).
 */
export function encodeMessage(message, method, shift = 0, ui = "en") {
  const script = detectScript(message.trim(), ui);
  const text = stripMarks(message.trim(), script);
  const table = cipherTable(method, script, shift);
  const map = new Map(table.map((r) => [r.plain, r.code]));
  const unsupported = new Set();
  const words = messageWords(text).map(({ text: w, br }) =>
    markRow(
      [...w].map((ch) => {
        const c = toLetter(ch, script);
        if (c) return { plain: c, code: String(map.get(c)), letter: true };
        if (/\p{L}/u.test(ch)) unsupported.add(ch);
        return { plain: ch, code: ch, letter: false };
      }),
      br,
    ),
  );
  return { script, rtl: script === "he", numeric: NUMERIC.has(method), table, words, unsupported: [...unsupported] };
}

/** Decode encoded words (as from encodeMessage) back to text, with Hebrew finals. */
export function decodeWords(words, table) {
  const back = new Map(table.map((r) => [String(r.code), r.plain]));
  const text = joinRows(words, (w) => w.map((it) => (it.letter ? back.get(it.code) : it.code)).join(""));
  return applyFinals(text);
}

/** Encode text with a letter cipher, as a string (Hebrew comes out in regular forms). */
export function encodeText(text, method, shift = 0, ui = "en") {
  return encodeMessage(text, method, shift, ui)
    .words.map((w) => w.map((it) => it.code).join(""))
    .join(" ");
}

/** Decode a letter cipher's text (the inverse of encodeText). */
export function decodeText(text, method, shift = 0, script = detectScript(text)) {
  const table = cipherTable(method, script, shift);
  const back = new Map(table.map((r) => [r.code, r.plain]));
  const out = [...text].map((ch) => {
    const c = toLetter(ch, script);
    return c ? back.get(c) : ch;
  });
  return applyFinals(out.join(""));
}

/**
 * Plan a sheet.
 * settings: { message, method, shift, ui } (ui: the studio's language, which
 * makes a Latin message Spanish when it is "es")
 * Returns the encoding plus { problems, decoded, wordSums, total, letters }.
 */
export function planCiphers({ message = "", method = "atbash", shift = 3, ui = "en" }) {
  const problems = [];
  if (!message.trim()) return { problems: [{ level: "error", code: "no-message" }], words: [] };
  const m = METHODS.includes(method) ? method : "atbash";
  const enc = encodeMessage(message, m, parseInt(shift, 10) || 0, ui);
  const letters = enc.words.flat().filter((it) => it.letter).length;
  if (!letters) problems.push({ level: "error", code: "cc-no-letters" });
  if (enc.unsupported.length) problems.push({ level: "warning", code: "cc-unsupported", chars: enc.unsupported.join(" ") });
  if (m === "gematria" && enc.script !== "he") problems.push({ level: "warning", code: "cc-gematria-en" });
  if (m === "caesar") {
    const n = ALPHABETS[enc.script].length;
    if ((((parseInt(shift, 10) || 0) % n) + n) % n === 0) problems.push({ level: "warning", code: "cc-shift-zero", n });
  }
  const wordSums = enc.numeric
    ? enc.words.map((w) => w.reduce((sum, it) => sum + (it.letter ? Number(it.code) : 0), 0))
    : [];
  const total = wordSums.reduce((a, b) => a + b, 0);
  return { ...enc, method: m, problems, letters, decoded: decodeWords(enc.words, enc.table), wordSums, total };
}

// Layout of the player sheet, in ems of the code font.
export const CELL = {
  gap: 0.3, // between letters of a word
  wordGap: 1.1, // between words
  passW: 0.7, // a pass-through character (punctuation, digits)
  codeH: 1.3, // the code
  writeH: 1.45, // the space to write the answer
  rowGap: 0.75,
};

/** Width of one cipher cell in ems: room for the longest code. */
export function cellWidth(table) {
  const longest = Math.max(1, ...table.map((r) => String(r.code).length));
  return longest === 1 ? 1.25 : 0.62 * longest + 0.45;
}

/** Width of a word in ems (with its sum box, if any). */
export function wordWidth(word, cellW, sum = null) {
  const items = word.reduce((w, it) => w + (it.letter ? cellW : CELL.passW), 0) + CELL.gap * (word.length - 1);
  return sum === null ? items : items + CELL.gap + 0.62 * (String(sum).length + 2) + 0.4;
}

/** Number of lines the words wrap to in a line `width` ems wide. */
export function countRows(words, cellW, width, sums = null) {
  let rows = 1;
  let used = 0;
  words.forEach((word, i) => {
    const w = wordWidth(word, cellW, sums ? sums[i] : null);
    if (used > 0 && (word.br || used + CELL.wordGap + w > width)) {
      rows++;
      used = 0;
    }
    if (used > 0) used += CELL.wordGap;
    // A word wider than the line wraps inside itself.
    if (w > width) {
      rows += Math.ceil(w / width) - 1;
      used = w % width;
    } else used += w;
  });
  return rows;
}

/** Split the alphabet table into rows of at most `maxCols` columns, evenly. */
export function chunkTable(table, maxCols) {
  const parts = Math.max(1, Math.ceil(table.length / Math.max(1, maxCols)));
  const per = Math.ceil(table.length / parts);
  const out = [];
  for (let i = 0; i < table.length; i += per) out.push(table.slice(i, i + per));
  return out;
}

/**
 * The largest code size (pt) at which the words fit `width` × `height` mm,
 * up to maxPt. Words stay whole while that costs at most half the size;
 * past that, a long word may break across lines.
 */
export function fitCells({ words, cellW, sums = null, width, height, maxPt, ptToMm = 0.3528 }) {
  if (!words.length) return maxPt;
  const lineEm = CELL.codeH + CELL.writeH + CELL.rowGap;
  const widest = Math.max(...words.map((w, i) => wordWidth(w, cellW, sums ? sums[i] : null)));
  const whole = width / (widest * ptToMm);
  const top = whole >= maxPt * 0.5 ? Math.min(maxPt, whole) : maxPt;
  const fits = (pt) => {
    const em = pt * ptToMm;
    return (countRows(words, cellW, width / em, sums) * lineEm - CELL.rowGap + rowBreaks(words) * CELL.rowGap) * em <= height;
  };
  if (fits(top)) return top;
  let lo = 1;
  let hi = top;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}
