// Crossword with marked squares: the answers are arranged into a crossword,
// and some cells are marked so that their letters, in order, spell a secret
// word. The grid is built in reading coordinates (across runs with the
// column number); a Hebrew grid is drawn mirrored, so it reads right to left.
// As in Spanish crosswords, accents are dropped (Á → A) and Ñ stays a letter.
import { foldAccents } from "../../alphabets.js";
import { sheetLang } from "../../i18n.js";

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

const FINALS = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };
const HEBREW = /[\u0590-\u05FF]/;

/** Letters of an answer as written (no spaces, punctuation, niqqud or accents, Ñ kept; Latin in capitals). */
export function answerLetters(text) {
  const folded = foldAccents(text).replace(/[ñÑ]/g, "\u0001");
  return [...folded.normalize("NFD").replace(/\p{M}/gu, "").toLocaleUpperCase("en").replace(/\u0001/g, "Ñ")].filter((ch) => /[\p{L}\p{N}]/u.test(ch));
}
/** A letter for matching: Hebrew final forms meet their regular form. */
export const base = (ch) => FINALS[ch] || ch;

/**
 * Lines of "answer - clue" (also "answer: clue" or a tab between them).
 * Returns [{ answer (as typed), letters, clue }].
 */
export function parseEntries(text) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const m = line.match(/^(.*?)(?:\t|\s[-–—]\s|:)(.*)$/);
      const answer = (m ? m[1] : line).trim();
      return { answer, letters: answerLetters(answer), clue: (m ? m[2] : "").trim() };
    })
    .filter((e) => e.letters.length >= 2);
}

const DIRS = { across: [0, 1], down: [1, 0] };

/** One attempt at a layout: words in the given order, each placed where it crosses most. */
function tryLayout(entries, rng, maxSide) {
  const cells = new Map(); // "r,c" -> { ch, dirs: Set }
  const placed = [];
  let box = null; // { r0, r1, c0, c1 }
  const at = (r, c) => cells.get(`${r},${c}`);

  const fits = (letters, r, c, dir) => {
    const [dr, dc] = DIRS[dir];
    const [pr, pc] = [dc, dr]; // perpendicular
    if (at(r - dr, c - dc) || at(r + dr * letters.length, c + dc * letters.length)) return -1;
    let crossings = 0;
    for (let i = 0; i < letters.length; i++) {
      const rr = r + dr * i;
      const cc = c + dc * i;
      const cell = at(rr, cc);
      if (cell) {
        if (base(cell.ch) !== base(letters[i]) || cell.dirs.has(dir)) return -1;
        crossings++;
      } else if (at(rr + pr, cc + pc) || at(rr - pr, cc - pc)) return -1;
    }
    return crossings;
  };
  const grownBox = (letters, r, c, dir) => {
    const [dr, dc] = DIRS[dir];
    const r1 = r + dr * (letters.length - 1);
    const c1 = c + dc * (letters.length - 1);
    if (!box) return { r0: r, r1, c0: c, c1 };
    return { r0: Math.min(box.r0, r), r1: Math.max(box.r1, r1), c0: Math.min(box.c0, c), c1: Math.max(box.c1, c1) };
  };
  const put = (entry, r, c, dir) => {
    const [dr, dc] = DIRS[dir];
    entry.letters.forEach((ch, i) => {
      const key = `${r + dr * i},${c + dc * i}`;
      const cell = cells.get(key) || { ch, dirs: new Set() };
      cell.dirs.add(dir);
      cells.set(key, cell);
    });
    box = grownBox(entry.letters, r, c, dir);
    placed.push({ ...entry, r, c, dir });
  };

  const left = [];
  for (const entry of entries) {
    if (!placed.length) {
      put(entry, 0, 0, "across");
      continue;
    }
    // Every crossing with a letter already in the grid.
    const options = [];
    for (const [key, cell] of cells) {
      const [r, c] = key.split(",").map(Number);
      for (const dir of ["across", "down"]) {
        if (cell.dirs.has(dir)) continue;
        const [dr, dc] = DIRS[dir];
        entry.letters.forEach((ch, i) => {
          if (base(ch) !== base(cell.ch)) return;
          const sr = r - dr * i;
          const sc = c - dc * i;
          const crossings = fits(entry.letters, sr, sc, dir);
          if (crossings < 1) return;
          const b = grownBox(entry.letters, sr, sc, dir);
          const h = b.r1 - b.r0 + 1;
          const w = b.c1 - b.c0 + 1;
          if (h > maxSide || w > maxSide) return;
          // Prefer more crossings and a squarer, smaller grid.
          const score = crossings * 12 - h * w * 0.15 - Math.abs(h - w) * 1.5 + rng() * 3;
          options.push({ sr, sc, dir, score });
        });
      }
    }
    if (!options.length) {
      left.push(entry);
      continue;
    }
    // One of the best few, so attempts differ and a tight early choice
    // doesn't keep shutting out later words.
    options.sort((a, b) => b.score - a.score);
    const o = options[Math.floor(rng() * Math.min(3, options.length))];
    put(entry, o.sr, o.sc, o.dir);
  }
  return { cells, placed, box, left };
}

/** Shuffle, keeping longer words roughly first. */
function order(entries, rng) {
  return entries
    .map((e) => ({ e, k: e.letters.length + rng() * 4 }))
    .sort((a, b) => b.k - a.k)
    .map((x) => x.e);
}

/**
 * Plan the crossword.
 * entries: from parseEntries; secret: the word spelled by the marked cells.
 * Returns { rows, cols, grid ([r][c] -> letter or null), words: [{ number, dir, answer, clue, r, c, length }],
 *           marks: [{ r, c, index }], secret, rtl, lang (the sheet's language: "he", "es" or "en";
 *           ui, the studio's language, makes Latin answers Spanish), left (answers that didn't fit), problems }.
 */
export function planCrossword({ entries, secret = "", seed = 1, attempts = 120, maxSide = 17, ui = "en" }) {
  const problems = [];
  if (entries.length < 2) return { problems: [{ level: "error", code: "cw-few-words" }] };
  const dupes = entries.map((e) => e.letters.map(base).join("")).filter((w, i, a) => a.indexOf(w) !== i);
  if (dupes.length) return { problems: [{ level: "error", code: "cw-duplicate" }] };
  const rng = mulberry32(seed * 7919);

  let best = null;
  for (let i = 0; i < attempts; i++) {
    let layout = tryLayout(order(entries, rng), rng, maxSide);
    // A second pass for words that found no crossing the first time.
    if (layout.left.length && layout.left.length < entries.length) {
      const again = tryLayout([...order(layout.placed, rng), ...layout.left], rng, maxSide);
      if (again.left.length < layout.left.length) layout = again;
    }
    const h = layout.box.r1 - layout.box.r0 + 1;
    const w = layout.box.c1 - layout.box.c0 + 1;
    const score = layout.placed.length * 1000 - h * w - Math.abs(h - w) * 4;
    if (!best || score > best.score) best = { ...layout, score, h, w };
  }

  const { box, placed, left } = best;
  const rows = best.h;
  const cols = best.w;
  const grid = Array.from({ length: rows }, () => Array(cols).fill(null));
  for (const [key, cell] of best.cells) {
    const [r, c] = key.split(",").map(Number);
    grid[r - box.r0][c - box.c0] = cell.ch;
  }

  // Numbers in reading order, one per cell where a word starts.
  const starts = placed
    .map((p) => ({ ...p, r: p.r - box.r0, c: p.c - box.c0 }))
    .sort((a, b) => a.r - b.r || a.c - b.c);
  const numberOf = new Map();
  const words = starts.map((p) => {
    const key = `${p.r},${p.c}`;
    if (!numberOf.has(key)) numberOf.set(key, numberOf.size + 1);
    return { number: numberOf.get(key), dir: p.dir, answer: p.answer, clue: p.clue, r: p.r, c: p.c, length: p.letters.length };
  });

  // Marked cells: one per letter of the secret, spread at random.
  const secretLetters = answerLetters(secret);
  const marks = [];
  const missing = new Set();
  const free = [];
  grid.forEach((row, r) => row.forEach((ch, c) => ch && free.push({ r, c, ch })));
  secretLetters.forEach((ch, index) => {
    const options = free.filter((f) => base(f.ch) === base(ch) && !marks.some((m) => m.r === f.r && m.c === f.c));
    if (!options.length) return missing.add(ch);
    const pick = options[Math.floor(rng() * options.length)];
    marks.push({ r: pick.r, c: pick.c, index: index + 1 });
  });

  if (left.length) problems.push({ level: "warning", code: "cw-left-out", words: left.map((e) => e.answer).join(", ") });
  if (missing.size) problems.push({ level: "error", code: "cw-secret-missing", letters: [...missing].join(" ") });
  if (entries.some((e) => !e.clue)) problems.push({ level: "warning", code: "cw-no-clue" });
  const rtl = HEBREW.test(entries.map((e) => e.answer).join(""));
  const text = entries.map((e) => `${e.answer} ${e.clue}`).join(" ");
  const lang = rtl ? "he" : sheetLang(text, ui === "es" ? "es" : "en") === "es" ? "es" : "en";
  return { problems, rows, cols, grid, words, marks, secret: secretLetters, rtl, lang, left: left.map((e) => e.answer) };
}

/** The studio's sample content, in each language (the tool and its phone card start from it). */
export const CROSSWORD_DEFAULTS = {
  he: {
    entries: `גמל - ספינת המדבר
דיונה - גבעת חול שהרוח מזיזה
נחש - זוחל בלי רגליים
שיטה - עץ מדבר קוצני
מכתש - בור ענק בנגב, כמו רמון
מצפן - מראה איפה הצפון
ואדי - אפיק נחל יבש
לטאה - זוחל קטן שמתחמם על הסלעים`,
    secret: "מים",
  },
  en: {
    entries: `CAMEL - Ship of the desert
OASIS - Green spot with water in the desert
DUNE - Hill of sand the wind moves
SCORPION - Desert creature with a stinging tail
ACACIA - Thorny desert tree
CANYON - Deep valley cut by a river
COMPASS - Shows which way is north
WADI - Dry riverbed that floods in winter
LIZARD - Small reptile basking on rocks`,
    secret: "SAND",
  },
  es: {
    entries: `CAMELLO - El barco del desierto
OASIS - Rincón verde con agua en mitad del desierto
DUNA - Colina de arena que mueve el viento
ESCORPIÓN - Bicho del desierto con un aguijón en la cola
ACACIA - Árbol espinoso del desierto
CAÑÓN - Valle profundo excavado por un río
BRÚJULA - Indica dónde está el norte
CACTUS - Planta con espinas que guarda agua
LAGARTIJA - Reptil pequeño que toma el sol en las rocas`,
    secret: "ARENA",
  },
};
