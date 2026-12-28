// Letter maze: a perfect maze (exactly one route between any two cells),
// with the message's letters placed in order along the route from start to
// finish and decoy letters scattered elsewhere. Cells are numbered row by
// row; each keeps a bit for every side that is open.
// Spanish accents are dropped (Á → A); Ñ stays a letter of its own.
import { alphabetOf, foldAccents } from "../../alphabets.js";
import { sheetLang } from "../../i18n.js";

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const N = 1;
export const E = 2;
export const S = 4;
export const W = 8;
const SIDES = [
  [N, -1, 0, S],
  [E, 0, 1, W],
  [S, 1, 0, N],
  [W, 0, -1, E],
];

const HEBREW = /[\u0590-\u05FF]/;
const DIGITS = "0123456789";

/** Letters and digits only, capitals for Latin, no niqqud or accents (Ñ kept). */
export function normalize(text) {
  const folded = foldAccents(String(text || "")).replace(/[ñÑ]/g, "\u0001");
  return [...folded.normalize("NFD").replace(/\p{M}/gu, "").toLocaleUpperCase("en").replace(/\u0001/g, "Ñ")].filter((ch) =>
    /[\p{L}\p{N}]/u.test(ch),
  );
}

/** Neighbouring cells reachable from cell i. */
export function neighbours(maze, i) {
  const { rows, cols, open } = maze;
  const r = Math.floor(i / cols);
  const c = i % cols;
  const out = [];
  for (const [bit, dr, dc] of SIDES) {
    const rr = r + dr;
    const cc = c + dc;
    if (open[i] & bit && rr >= 0 && rr < rows && cc >= 0 && cc < cols) out.push(rr * cols + cc);
  }
  return out;
}

/** A perfect maze by randomised depth-first search (the "recursive backtracker"). */
export function generateMaze(rows, cols, rng) {
  const open = new Uint8Array(rows * cols);
  const seen = new Uint8Array(rows * cols);
  const stack = [Math.floor(rng() * rows * cols)];
  seen[stack[0]] = 1;
  while (stack.length) {
    const i = stack[stack.length - 1];
    const r = Math.floor(i / cols);
    const c = i % cols;
    const options = SIDES.filter(([, dr, dc]) => {
      const rr = r + dr;
      const cc = c + dc;
      return rr >= 0 && rr < rows && cc >= 0 && cc < cols && !seen[rr * cols + cc];
    });
    if (!options.length) {
      stack.pop();
      continue;
    }
    const [bit, dr, dc, back] = options[Math.floor(rng() * options.length)];
    const j = (r + dr) * cols + (c + dc);
    open[i] |= bit;
    open[j] |= back;
    seen[j] = 1;
    stack.push(j);
  }
  return { rows, cols, open };
}

/** Distances (in steps) from a set of cells to every cell. */
export function distances(maze, from) {
  const dist = new Int32Array(maze.rows * maze.cols).fill(-1);
  const queue = [...from];
  for (const i of from) dist[i] = 0;
  for (let q = 0; q < queue.length; q++) {
    for (const j of neighbours(maze, queue[q])) {
      if (dist[j] >= 0) continue;
      dist[j] = dist[queue[q]] + 1;
      queue.push(j);
    }
  }
  return dist;
}

/** The route between two cells (one in a perfect maze), as a list of cells. */
export function pathBetween(maze, a, b) {
  const dist = distances(maze, [b]);
  if (dist[a] < 0) return null;
  const path = [a];
  let i = a;
  while (i !== b) {
    i = neighbours(maze, i).find((j) => dist[j] === dist[i] - 1);
    path.push(i);
  }
  return path;
}

/** Perfect: every cell reachable and no loops (a tree has cells − 1 passages). */
export function isPerfect(maze) {
  let passages = 0;
  for (let i = 0; i < maze.open.length; i++) passages += neighbours(maze, i).length;
  passages /= 2;
  const dist = distances(maze, [0]);
  return passages === maze.open.length - 1 && dist.every((d) => d >= 0);
}

/** Start in the top corner where reading starts, finish in the opposite bottom corner. */
export function endpoints(rows, cols, rtl) {
  return rtl ? [cols - 1, (rows - 1) * cols] : [0, rows * cols - 1];
}

/** Spread k letters along a path of p cells: k increasing indexes. */
export function spread(p, k) {
  return Array.from({ length: k }, (_, i) => Math.min(p - 1, Math.floor(((i + 0.5) * p) / k)));
}

function build(rows, cols, rtl, rng) {
  const maze = generateMaze(rows, cols, rng);
  const [start, finish] = endpoints(rows, cols, rtl);
  return { maze, start, finish, path: pathBetween(maze, start, finish) };
}

/**
 * Plan the maze.
 * rows/cols: 0 = choose the smallest that gives a long enough route;
 * aspect: rows per column for the automatic size (follow the page);
 * level: for the automatic size, how long the route is per letter (easy 3, medium 5, hard 8 cells);
 * decoys: "near" (only in side passages close to the route) | "everywhere" | "none";
 * ui: the studio's language (a Latin message is Spanish when it is "es"). The
 * plan's lang is the maze's language ("he", "es" or "en"), for its labels and decoys.
 */
export function planLetterMaze({
  message = "",
  rows = 0,
  cols = 0,
  aspect = 1.3,
  level = "medium",
  decoys = "everywhere",
  seed = 1,
  maxSide = 40,
  ui = "en",
}) {
  const problems = [];
  const msg = normalize(message);
  if (!msg.length) return { problems: [{ level: "error", code: "lm-no-message" }] };
  const rtl = HEBREW.test(message);
  const lang = rtl ? "he" : sheetLang(message, ui === "es" ? "es" : "en") === "es" ? "es" : "en";
  const rng = mulberry32(seed * 6151 + 3);
  // Two cells per letter at least, so that letters don't all sit side by side.
  const want = Math.max(msg.length * 2, msg.length + 4);
  const perLetter = { easy: 3, medium: 5, hard: 8 }[level] || 5;

  let found = null;
  const fixed = parseInt(rows, 10) > 0 && parseInt(cols, 10) > 0;
  if (fixed) {
    const r = Math.min(maxSide, Math.max(2, parseInt(rows, 10)));
    const c = Math.min(maxSide, Math.max(2, parseInt(cols, 10)));
    let best = null;
    for (let attempt = 0; attempt < 40; attempt++) {
      const b = build(r, c, rtl, rng);
      if (!best || b.path.length > best.path.length) best = b;
      if (b.path.length >= want) break;
    }
    if (best.path.length < msg.length) {
      const suggest = autoSize(msg.length, want, aspect, rtl, seed, maxSide);
      return {
        problems: [{ level: "error", code: "lm-too-short", letters: msg.length, path: best.path.length, rows: suggest?.rows, cols: suggest?.cols }],
      };
    }
    if (best.path.length < want) problems.push({ level: "warning", code: "lm-crowded", letters: msg.length, path: best.path.length });
    found = best;
  } else {
    found = autoSize(msg.length, Math.max(want, msg.length * perLetter), aspect, rtl, seed, maxSide, rng);
    if (!found) return { problems: [{ level: "error", code: "lm-too-long", max: maxSide }] };
  }

  const { maze, start, finish, path } = found;
  const count = maze.rows * maze.cols;
  const letters = Array(count).fill("");
  const onPath = new Set(path);
  const slots = spread(path.length, msg.length).map((k) => path[k]);
  slots.forEach((cell, i) => (letters[cell] = msg[i]));

  // Decoys at the same density as on the route, so the route doesn't stand out.
  const density = msg.length / path.length;
  let pool = [];
  if (decoys === "everywhere") pool = [...Array(count).keys()].filter((i) => !onPath.has(i));
  if (decoys === "near") {
    const dist = distances(maze, path);
    const reach = Math.max(2, Math.round(1 / density) + 1);
    pool = [...Array(count).keys()].filter((i) => !onPath.has(i) && dist[i] <= reach);
  }
  const shuffled = pool.map((i) => [rng(), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
  const decoyCells = shuffled.slice(0, Math.round(density * pool.length));
  const script = msg.some((ch) => HEBREW.test(ch)) ? alphabetOf("he") : msg.every((ch) => /\d/.test(ch)) ? DIGITS : alphabetOf(lang === "es" ? "es" : "en");
  for (const i of decoyCells) {
    // Half from the message itself, so its letters aren't a giveaway.
    letters[i] = rng() < 0.5 ? msg[Math.floor(rng() * msg.length)] : script[Math.floor(rng() * script.length)];
  }

  return {
    problems,
    rtl,
    lang,
    rows: maze.rows,
    cols: maze.cols,
    open: maze.open,
    start,
    finish,
    path,
    slots,
    decoyCells,
    letters,
    message: msg.join(""),
  };
}

/** The smallest maze (for the page's shape) whose route is long enough. */
function autoSize(letters, want, aspect, rtl, seed, maxSide, rng = mulberry32(seed * 6151 + 3)) {
  for (let c = 3; c <= maxSide; c++) {
    const r = Math.min(maxSide, Math.max(3, Math.round(c * aspect)));
    for (let attempt = 0; attempt < 8; attempt++) {
      const b = build(r, c, rtl, rng);
      if (b.path.length >= want) return { ...b, rows: r, cols: c };
    }
  }
  return null;
}
