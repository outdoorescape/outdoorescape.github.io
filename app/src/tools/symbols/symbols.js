// Symbol cipher: every letter is drawn as a symbol. Symbols are described in
// a unit square (0..1) so they can be drawn at any size.
import { alphabetFor } from "../wheel/wheel.js";
import { alphabetOf, foldAccents } from "../../alphabets.js";
import { markRow, messageWords, rowBreaks } from "../../print/rows.js";

const FINALS = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pigpen: a tic-tac-toe grid (9 cells), the same with dots (9), an X
 * (4 parts) and the X with dots (4) — 26 symbols. Each symbol is the outline
 * of its cell. Hebrew uses the first 22. Spanish's 27 letters don't fit: its
 * Ñ stays a letter (planSymbols warns), unless the set has room (shapes).
 */
export function pigpen() {
  const out = [];
  for (const dot of [false, true]) {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const lines = [];
        if (r > 0) lines.push([0, 0, 1, 0]);
        if (r < 2) lines.push([0, 1, 1, 1]);
        if (c > 0) lines.push([0, 0, 0, 1]);
        if (c < 2) lines.push([1, 0, 1, 1]);
        out.push({ lines, dot });
      }
    }
  }
  // X parts: the two lines that meet at the centre around each wedge.
  const wedges = [
    [[0, 0, 0.5, 0.5], [0.5, 0.5, 1, 0]], // top
    [[1, 0, 0.5, 0.5], [0.5, 0.5, 1, 1]], // right
    [[0, 1, 0.5, 0.5], [0.5, 0.5, 1, 1]], // bottom
    [[0, 0, 0.5, 0.5], [0.5, 0.5, 0, 1]], // left
  ];
  // The dot sits inside the wedge, away from the point.
  const wedgeDots = [[0.5, 0.2], [0.8, 0.5], [0.5, 0.8], [0.2, 0.5]];
  for (const dot of [false, true]) {
    wedges.forEach((lines, i) => out.push({ lines, dot, dotAt: wedgeDots[i] }));
  }
  return out;
}

/** Shapes: an outline (circle, triangle, square, diamond, hexagon) with a mark inside. */
export function shapes() {
  const outlines = ["circle", "triangle", "square", "diamond", "hexagon"];
  const marks = ["none", "dot", "bar", "cross", "fill", "ring"];
  const out = [];
  for (const mark of marks) for (const outline of outlines) out.push({ outline, mark });
  return out;
}

export const SETS = { pigpen, shapes };

/**
 * Letter → symbol mapping. With shuffle, symbols are dealt to letters in a
 * random (seeded) order so the code can't be read from general knowledge.
 */
export function makeKey(name, set, shuffle, seed) {
  const letters = [...alphabetOf(name)];
  const symbols = SETS[set]().slice(0, letters.length);
  const order = symbols.map((_, i) => i);
  if (shuffle) {
    const rng = mulberry32(seed * 7919);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
  }
  return letters.map((letter, i) => ({ letter, symbol: symbols[order[i]] }));
}

/** The message as words of tokens: { symbol, letter } or { char } for anything not in the key. */
export function encodeMessage(text, key, name) {
  const byLetter = new Map(key.map((k) => [k.letter, k.symbol]));
  return messageWords(text).map(({ text: word, br }) =>
    markRow(
      [...word].map((ch) => {
        // Accents come off (á → A), Ñ stays: it's in the Spanish key, or left as it is.
        let c = name === "he" ? FINALS[ch] || ch : foldAccents(ch).toUpperCase();
        return byLetter.has(c) ? { letter: c, symbol: byLetter.get(c) } : { char: ch };
      }),
      br,
    ),
  );
}

export function planSymbols({ message = "", set = "pigpen", shuffle = false, seed = 1 }) {
  const text = message.trim();
  if (!text) return { problems: [{ level: "error", code: "no-message" }] };
  // Spanish (with its Ñ) when the message has an Ñ and the set has a symbol for every letter.
  let name = alphabetFor(text);
  if (name === "en" && /ñ/i.test(text) && SETS[set]().length >= alphabetOf("es").length) name = "es";
  const key = makeKey(name, set, shuffle, seed);
  const words = encodeMessage(text, key, name);
  const plain = [...new Set(words.flat().filter((tk) => tk.char && /\p{L}/u.test(tk.char)).map((tk) => tk.char))];
  const problems = plain.length ? [{ level: "warning", code: "off-wheel", chars: plain.join(" ") }] : [];
  return { problems, name, rtl: name === "he", key, words };
}

/**
 * Symbol sizes (mm) that fit the page: the message's symbols no larger than
 * asked, shrunk until its longest word fits a line and all its lines fit the
 * page; the key's cells shrunk until every letter fits. width, height: the
 * room on the page for the message, and for the key, in mm.
 */
export function fitSizes(words, keyCount, { size = 12, width, height, keyHeight = height, min = 4 }) {
  const wordWidth = (word, s) => word.reduce((w, tk) => w + (tk.symbol ? s : s * 0.7 + 1.2), 0);
  const lines = (s) => {
    let n = 1;
    let x = 0;
    for (const word of words) {
      const w = wordWidth(word, s);
      if (x && (word.br || x + s * 0.9 + w > width)) {
        n++;
        x = w;
      } else x += (x ? s * 0.9 : 0) + w;
    }
    return n;
  };
  const fits = (s) => Math.max(0, ...words.map((w) => wordWidth(w, s))) <= width && lines(s) * s * 1.35 + rowBreaks(words) * s * 0.35 <= height;
  let s = Math.max(min, size);
  while (s > min && !fits(s)) s = Math.max(min, s - 0.5);
  const keyFits = (k) => {
    const cols = Math.max(1, Math.floor((width + 3) / (k * 2.4 + 3)));
    const rows = Math.ceil(keyCount / cols);
    return rows * (k + 3.4) + (rows - 1) * 3 <= keyHeight;
  };
  let k = Math.min(s, 9);
  while (k > min && !keyFits(k)) k = Math.max(min, k - 0.5);
  return { size: s, keySize: k };
}
