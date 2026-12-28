// Word search with a message: the listed words are hidden in a grid sized so
// that exactly the message's letters are left over. Read in order (row by
// row, in the message's direction), the leftover letters spell the message.
// Spanish accents are dropped (Á → A) and Ñ stays a letter of its own.
import { alphabetOf, foldAccents } from "../../alphabets.js";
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

const HEBREW = /[\u0590-\u05FF]/;
/** Letters and digits only, capitals for Latin, no niqqud or accents (Ñ kept). */
export function normalize(text) {
  const folded = foldAccents(text).replace(/[ñÑ]/g, "\u0001");
  return [...folded.normalize("NFD").replace(/\p{M}/gu, "").toLocaleUpperCase("en").replace(/\u0001/g, "Ñ")].filter((ch) =>
    /[\p{L}\p{N}]/u.test(ch),
  );
}

/**
 * Directions as [dRow, dCol] on the page. "Forward" follows the script: for
 * Hebrew it runs right to left.
 *  easy: forward and down; medium: also diagonals going forward and down;
 *  hard: all eight, backwards included.
 */
export function directionsFor(level, rtl) {
  const f = rtl ? -1 : 1;
  const easy = [[0, f], [1, 0]];
  const medium = [...easy, [1, f], [-1, f]];
  const all = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  return { easy, medium, hard: all }[level] || medium;
}

const ALL_DIRS = directionsFor("hard");

/** How many times a word can be found in the grid (any direction; a palindrome counts once). */
export function countOccurrences(grid, word) {
  const rows = grid.length;
  const cols = grid[0].length;
  const seen = new Set();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      for (const [dr, dc] of ALL_DIRS) {
        const cells = [];
        let i = 0;
        for (; i < word.length; i++) {
          const rr = r + dr * i;
          const cc = c + dc * i;
          if (rr < 0 || rr >= rows || cc < 0 || cc >= cols || grid[rr][cc] !== word[i]) break;
          cells.push(rr * cols + cc);
        }
        if (i === word.length) seen.add([...cells].sort((a, b) => a - b).join(","));
      }
    }
  }
  return seen.size;
}

/** Reading order of the cells: rows top to bottom, each in the script's direction. */
export function readingOrder(rows, cols, rtl) {
  const order = [];
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) order.push([r, rtl ? cols - 1 - k : k]);
  }
  return order;
}

/**
 * Try to place every word in a rows × cols grid so that exactly `free` cells
 * stay empty. Words may cross where their letters agree; the number of
 * crossings is steered to hit the target.
 */
function tryPlace(words, rows, cols, free, dirs, rng) {
  const grid = Array.from({ length: rows }, () => Array(cols).fill(null));
  const total = words.reduce((s, w) => s + w.length, 0);
  let needOverlap = total + free - rows * cols;
  if (needOverlap < 0) return null;
  const placements = [];
  // Longest first: they are the hardest to fit.
  const order = [...words].sort((a, b) => b.length - a.length || rng() - 0.5);
  for (const word of order) {
    const options = [];
    for (const [dr, dc] of dirs) {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const er = r + dr * (word.length - 1);
          const ec = c + dc * (word.length - 1);
          if (er < 0 || er >= rows || ec < 0 || ec >= cols) continue;
          let overlap = 0;
          let fits = true;
          for (let i = 0; i < word.length; i++) {
            const g = grid[r + dr * i][c + dc * i];
            if (g === null) continue;
            if (g !== word[i]) {
              fits = false;
              break;
            }
            overlap++;
          }
          // Never hide a word entirely inside another.
          if (fits && overlap < word.length) options.push({ r, c, dr, dc, overlap });
        }
      }
    }
    // Cross other words while crossings are still needed, otherwise keep clear.
    let pool = options.filter((o) => (needOverlap > 0 ? o.overlap > 0 && o.overlap <= needOverlap : o.overlap === 0));
    if (!pool.length) pool = options.filter((o) => o.overlap <= needOverlap);
    if (!pool.length) return null;
    const o = pool[Math.floor(rng() * pool.length)];
    const cells = [];
    for (let i = 0; i < word.length; i++) {
      grid[o.r + o.dr * i][o.c + o.dc * i] = word[i];
      cells.push([o.r + o.dr * i, o.c + o.dc * i]);
    }
    needOverlap -= o.overlap;
    placements.push({ word: word.join(""), cells });
  }
  if (needOverlap !== 0) return null;
  return { grid, placements };
}

/** Grid shapes to try, smallest first, from square to a little wider. */
function shapes(minCells, maxLen, maxSide) {
  const list = [];
  for (let r = 3; r <= maxSide; r++) {
    for (let c = r; c <= Math.min(maxSide, r + 3); c++) {
      if (r * c >= minCells && c >= maxLen) list.push([r, c]);
    }
  }
  return list.sort((a, b) => a[0] * a[1] - b[0] * b[1]);
}

/**
 * Plan the puzzle.
 * words: text, one word per line (or comma separated); message: may be empty
 * (then the leftover cells get random letters).
 * rows/cols: 0 = choose automatically. ui: the studio's language (Latin words
 * are Spanish when it is "es"); the plan's lang is the puzzle's ("he", "es", "en").
 */
export function planWordSearch({ words = "", message = "", level = "medium", rows = 0, cols = 0, seed = 1, maxSide = 18, ui = "en" }) {
  const problems = [];
  const list = words
    .split(/[\n,]+/)
    .map((w) => w.trim())
    .filter(Boolean);
  const norm = list.map(normalize).filter((w) => w.length >= 2);
  const msg = normalize(message);
  if (!norm.length) problems.push({ level: "error", code: "ws-no-words" });
  if (problems.length) return { problems };

  const allText = list.join("") + message;
  const rtl = HEBREW.test(allText);
  const lang = rtl ? "he" : sheetLang(allText, ui === "es" ? "es" : "en") === "es" ? "es" : "en";
  const dirs = directionsFor(level, rtl);
  const rng = mulberry32(seed * 7919);
  const maxLen = Math.max(...norm.map((w) => w.length));
  const total = norm.reduce((s, w) => s + w.length, 0);

  // Same word twice: one of them could never be found on its own.
  const dupes = norm.map((w) => w.join("")).filter((w, i, a) => a.indexOf(w) !== i);
  if (dupes.length) problems.push({ level: "error", code: "ws-duplicate", words: [...new Set(dupes)].join(", ") });
  if (maxLen > maxSide) problems.push({ level: "error", code: "ws-too-long", max: maxSide });
  if (problems.length) return { problems };

  // Without a message, about a third of the grid is random filler.
  const free = msg.length || Math.round(total * 0.5);
  const fixed = parseInt(rows, 10) > 0 && parseInt(cols, 10) > 0;
  const candidates = fixed
    ? [[parseInt(rows, 10), parseInt(cols, 10)]]
    : shapes(free + Math.ceil(total * 0.6), maxLen, maxSide).filter(([r, c]) => r * c <= free + total);

  const filler = alphabetOf(lang);
  for (const [r, c] of candidates) {
    for (let attempt = 0; attempt < 60; attempt++) {
      const placed = tryPlace(norm, r, c, free, dirs, rng);
      if (!placed) continue;
      const { grid, placements } = placed;
      const order = readingOrder(r, c, rtl);
      const freeCells = order.filter(([rr, cc]) => grid[rr][cc] === null);
      freeCells.forEach(([rr, cc], i) => {
        grid[rr][cc] = msg.length ? msg[i] : filler[Math.floor(rng() * filler.length)];
      });
      // Every word exactly once, or the leftover letters would be ambiguous.
      if (norm.some((w) => countOccurrences(grid, w) !== 1)) continue;
      return {
        problems,
        rows: r,
        cols: c,
        grid,
        rtl,
        lang,
        placements,
        freeCells,
        message: msg.join(""),
        words: list,
      };
    }
  }
  if (fixed) {
    const cells = parseInt(rows, 10) * parseInt(cols, 10);
    problems.push({ level: "error", code: "ws-no-fit-fixed", cells, need: free + total });
  } else problems.push({ level: "error", code: "ws-no-fit" });
  return { problems };
}

/** The studio's sample content, in each language (the tool and its phone card start from it). */
export const WORDSEARCH_DEFAULTS = {
  he: {
    words: "גמל\nחול\nדיונה\nשיטה\nמכתש\nואדי\nנחש\nעקרב\nצל\nמעיין",
    message: "הקוד הוא שבע",
  },
  en: {
    words: "CAMEL\nSAND\nDUNE\nACACIA\nCRATER\nWADI\nSNAKE\nSCORPION\nSHADE\nSPRING",
    message: "The code is seven",
  },
  es: {
    words: "CAMELLO\nARENA\nDUNA\nACACIA\nCRÁTER\nOASIS\nSERPIENTE\nESCORPIÓN\nSOMBRA\nMANANTIAL",
    message: "El código es siete",
  },
};
