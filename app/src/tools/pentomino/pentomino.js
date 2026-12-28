// Pentomino silhouettes: an outline to fill with a few of the twelve
// pentominoes (the pieces of five squares, named by the letters they look
// like). Some squares of the outline carry a mark ①②③…; each piece has a
// digit, and the digits of the pieces that cover the marks, in order, are the
// code. The outline is grown from the pieces themselves, then every way to
// fill it is counted: a mark only goes on a square that the same piece covers
// in every one of them, so whichever way the players fill it, the code is the
// same. Pieces may be turned and flipped, as wooden ones can.
import { mulberry32 } from "../lettermaze/maze.js";
import { sheetGeometry } from "../../print/paper.js";

// Each piece as rows of squares (X), in its usual drawing.
const SHAPES = {
  F: [".XX", "XX.", ".X."],
  I: ["XXXXX"],
  L: ["X.", "X.", "X.", "XX"],
  N: [".X", ".X", "XX", "X."],
  P: ["XX", "XX", "X."],
  T: ["XXX", ".X.", ".X."],
  U: ["X.X", "XXX"],
  V: ["X..", "X..", "XXX"],
  W: ["X..", "XX.", ".XX"],
  X: [".X.", "XXX", ".X."],
  Y: [".X", "XX", ".X", ".X"],
  Z: ["XX.", ".X.", ".XX"],
};
export const NAMES = Object.keys(SHAPES);
// More pieces make outlines with too many ways to fill them, and slow to check.
export const MAX_PIECES = 8;

const cellsOf = (rows) => rows.flatMap((row, r) => [...row].flatMap((ch, c) => (ch === "X" ? [[r, c]] : [])));
const norm = (cells) => {
  const r0 = Math.min(...cells.map(([r]) => r));
  const c0 = Math.min(...cells.map(([, c]) => c));
  return cells.map(([r, c]) => [r - r0, c - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};

/** The piece's distinct orientations (turned and flipped), each its squares from the top left. */
function orientationsOf(cells) {
  const seen = new Map();
  let cur = cells;
  for (let flip = 0; flip < 2; flip++) {
    for (let turn = 0; turn < 4; turn++) {
      const n = norm(cur);
      seen.set(JSON.stringify(n), n);
      cur = cur.map(([r, c]) => [c, -r]);
    }
    cur = cur.map(([r, c]) => [r, -c]);
  }
  return [...seen.values()];
}

export const PIECES = Object.fromEntries(NAMES.map((n) => [n, cellsOf(SHAPES[n])]));
const ORIENT = Object.fromEntries(NAMES.map((n) => [n, orientationsOf(PIECES[n])]));

/** A piece laid flat, wider than tall: for the cut-out sheet and the legend. */
export function flatPiece(name) {
  const o = ORIENT[name].find((cells) => {
    const w = Math.max(...cells.map(([, c]) => c)) + 1;
    const h = Math.max(...cells.map(([r]) => r)) + 1;
    return w >= h;
  });
  return o || PIECES[name];
}

/**
 * The squares and their sizes the outline may take on a page: the outline
 * shares its page with the title, the rules and the pieces' digits.
 */
export function shapeBounds(paper = "A4", cellMm = 20) {
  const f = sheetGeometry(paper);
  const cell = Math.max(8, Math.min(40, +cellMm || 20));
  const reserved = { A4: 92, A5: 72, A6: 56 }[f.paper] ?? 92;
  return {
    cell,
    cols: Math.max(1, Math.floor((f.frameW - 2 * f.mark - 2) / cell)),
    rows: Math.max(1, Math.floor((f.frameH - reserved) / cell)),
  };
}

const key = (r, c) => `${r},${c}`;

/** Grow an outline from n pieces, each laid touching the last ones, as compact as it can. */
function grow(names, rng, maxCols, maxRows) {
  const placed = [];
  const taken = new Set();
  let box = null;
  for (const name of names) {
    let options = [];
    for (const o of ORIENT[name]) {
      if (!box) {
        const h = Math.max(...o.map(([r]) => r)) + 1;
        const w = Math.max(...o.map(([, c]) => c)) + 1;
        if (w <= maxCols && h <= maxRows) options.push({ cells: o, score: 0 });
        continue;
      }
      // Every shift that keeps the union inside the bounds.
      const oh = Math.max(...o.map(([r]) => r));
      const ow = Math.max(...o.map(([, c]) => c));
      for (let dr = box.r1 - maxRows + 1; dr <= box.r0 + maxRows - 1 - oh; dr++) {
        for (let dc = box.c1 - maxCols + 1; dc <= box.c0 + maxCols - 1 - ow; dc++) {
          const cells = o.map(([r, c]) => [r + dr, c + dc]);
          if (cells.some(([r, c]) => taken.has(key(r, c)))) continue;
          const r0 = Math.min(box.r0, dr);
          const r1 = Math.max(box.r1, dr + oh);
          const c0 = Math.min(box.c0, dc);
          const c1 = Math.max(box.c1, dc + ow);
          if (r1 - r0 + 1 > maxRows || c1 - c0 + 1 > maxCols) continue;
          let touch = 0;
          for (const [r, c] of cells) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (taken.has(key(r + a, c + b))) touch++;
          if (!touch) continue;
          options.push({ cells, score: touch - 0.12 * (r1 - r0 + 1) * (c1 - c0 + 1) + rng() * 2.5 });
        }
      }
    }
    if (!options.length) return null;
    options.sort((a, b) => b.score - a.score);
    const pick = options[Math.floor(rng() * Math.min(3, options.length))];
    placed.push({ name, cells: pick.cells });
    for (const [r, c] of pick.cells) taken.add(key(r, c));
    const rs = pick.cells.map(([r]) => r);
    const cs = pick.cells.map(([, c]) => c);
    box = box
      ? { r0: Math.min(box.r0, ...rs), r1: Math.max(box.r1, ...rs), c0: Math.min(box.c0, ...cs), c1: Math.max(box.c1, ...cs) }
      : { r0: Math.min(...rs), r1: Math.max(...rs), c0: Math.min(...cs), c1: Math.max(...cs) };
  }
  // From the top left.
  return placed.map((p) => ({ name: p.name, cells: p.cells.map(([r, c]) => [r - box.r0, c - box.c0]) }));
}

/** Does the outline enclose empty squares? (A hole would give the shape away.) */
function hasHole(cells) {
  const set = new Set(cells.map(([r, c]) => key(r, c)));
  const rows = Math.max(...cells.map(([r]) => r)) + 1;
  const cols = Math.max(...cells.map(([, c]) => c)) + 1;
  const out = new Set([key(-1, -1)]);
  const stack = [[-1, -1]];
  while (stack.length) {
    const [r, c] = stack.pop();
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nr = r + a;
      const nc = c + b;
      if (nr < -1 || nc < -1 || nr > rows || nc > cols) continue;
      const k = key(nr, nc);
      if (out.has(k) || set.has(k)) continue;
      out.add(k);
      stack.push([nr, nc]);
    }
  }
  return (rows + 2) * (cols + 2) - out.size - set.size > 0;
}

/**
 * Every way to fill the outline with exactly these pieces, up to cap.
 * Returns { count, first, agree }: first is one filling (the piece index of
 * each square, in the outline's order), agree[i] whether every filling found
 * puts the same piece on square i. count === cap means there may be more.
 */
export function solve(cells, names, cap = 400) {
  // A grid with a border of outside squares: -2 outside, -1 empty, else the piece.
  const rows = Math.max(...cells.map(([r]) => r)) + 3;
  const cols = Math.max(...cells.map(([, c]) => c)) + 3;
  const grid = new Int8Array(rows * cols).fill(-2);
  const at = cells.map(([r, c]) => (r + 1) * cols + c + 1);
  for (const g of at) grid[g] = -1;
  // Squares in reading order, so the first empty one is always the top-left.
  const order = at.slice().sort((a, b) => a - b);
  const used = new Array(names.length).fill(false);
  // Each orientation as offsets from its first square, in grid steps.
  const orient = names.map((n) => ORIENT[n].map((o) => o.map(([r, c]) => (r - o[0][0]) * cols + (c - o[0][1]))));
  const seen = new Int32Array(rows * cols);
  let stamp = 0;
  const stack = new Int32Array(rows * cols);
  // Every empty area must hold a whole number of pieces.
  const areasFit = () => {
    stamp++;
    for (const g of order) {
      if (grid[g] !== -1 || seen[g] === stamp) continue;
      let size = 0;
      let top = 0;
      stack[top++] = g;
      seen[g] = stamp;
      while (top) {
        const x = stack[--top];
        size++;
        for (const y of [x + 1, x - 1, x + cols, x - cols]) {
          if (grid[y] === -1 && seen[y] !== stamp) {
            seen[y] = stamp;
            stack[top++] = y;
          }
        }
      }
      if (size % 5) return false;
    }
    return true;
  };
  let count = 0;
  let first = null;
  let agree = null;
  const go = (from) => {
    let k = from;
    while (k < order.length && grid[order[k]] !== -1) k++;
    if (k === order.length) {
      count++;
      const now = at.map((g) => grid[g]);
      if (!first) {
        first = now;
        agree = first.map(() => true);
      } else {
        for (let i = 0; i < now.length; i++) if (now[i] !== first[i]) agree[i] = false;
      }
      return;
    }
    const g = order[k];
    for (let p = 0; p < names.length; p++) {
      if (used[p]) continue;
      for (const o of orient[p]) {
        let fits = true;
        for (const d of o) {
          if (grid[g + d] !== -1) {
            fits = false;
            break;
          }
        }
        if (!fits) continue;
        for (const d of o) grid[g + d] = p;
        used[p] = true;
        if (areasFit()) go(k + 1);
        used[p] = false;
        for (const d of o) grid[g + d] = -1;
        if (count >= cap) return;
      }
    }
  };
  go(0);
  return { count, first, agree };
}

const shuffle = (list, rng) => {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/**
 * Plan a silhouette.
 * settings: { code: digits, pieces: how many pieces (3–8), seed,
 *   paper, cell: a square's side in mm }
 * Returns { rows, cols, cells: the outline's squares [r, c],
 *   pieces: [{ name, digit, cells }] (one filling, for the answer key),
 *   marks: [{ r, c, n, piece }] (n from 1, in reading order),
 *   ways: how many fillings (cap: many), code, problems }.
 */
export function planPentomino({ code = "", pieces = 5, seed = 1, paper = "A4", cell = 20 } = {}) {
  const problems = [];
  const digits = String(code).replace(/\D/g, "");
  if (String(code).replace(/\s/g, "") !== digits) problems.push({ level: "warning", code: "pt-only-digits" });
  const n = Math.max(3, Math.min(MAX_PIECES, parseInt(pieces, 10) || 5));
  const bounds = shapeBounds(paper, cell);
  if (!digits) problems.push({ level: "error", code: "pt-no-code" });
  else if (digits.length > Math.min(6, n)) problems.push({ level: "error", code: "pt-too-long", max: Math.min(6, n) });
  const empty = { rows: 0, cols: 0, cells: [], pieces: [], marks: [], ways: 0, code: digits, bounds, problems };
  if (problems.some((p) => p.level === "error")) return empty;
  if (bounds.rows * bounds.cols < 5 * n * 1.15) {
    problems.push({ level: "error", code: "pt-too-big", n });
    return empty;
  }

  const rng = mulberry32(Math.max(1, parseInt(seed, 10) || 1) * 104729 + n * 31 + 7);
  const CAP = 120;
  for (let attempt = 0; attempt < 80; attempt++) {
    const names = shuffle(NAMES, rng).slice(0, n);
    const grown = grow(names, rng, bounds.cols, bounds.rows);
    if (!grown) continue;
    const cells = grown.flatMap((p) => p.cells);
    if (hasHole(cells)) continue;
    const { count, first, agree } = solve(cells, names, CAP);
    if (!first || count >= CAP) continue;
    // Squares the same piece covers in every filling, by piece.
    const forced = new Map();
    first.forEach((p, i) => {
      if (!agree[i]) return;
      if (!forced.has(p)) forced.set(p, []);
      forced.get(p).push(i);
    });
    if (forced.size < digits.length) continue;
    const chosen = shuffle([...forced.keys()], rng).slice(0, digits.length);
    // A square for each chosen piece, away from the outline's edge if it can.
    const set = new Set(cells.map(([r, c]) => key(r, c)));
    const inside = (i) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => set.has(key(cells[i][0] + a, cells[i][1] + b))).length;
    const spots = chosen.map((p) => {
      const list = shuffle(forced.get(p), rng).sort((a, b) => inside(b) - inside(a));
      return { i: list[0], piece: p };
    });
    spots.sort((a, b) => cells[a.i][0] - cells[b.i][0] || cells[a.i][1] - cells[b.i][1]);
    // Digits: the marked pieces carry the code's, the others any.
    const digitOf = new Array(n).fill(null);
    spots.forEach((s, k) => (digitOf[s.piece] = digits[k]));
    for (let p = 0; p < n; p++) if (digitOf[p] === null) digitOf[p] = String(Math.floor(rng() * 10));
    const rows = Math.max(...cells.map(([r]) => r)) + 1;
    const cols = Math.max(...cells.map(([, c]) => c)) + 1;
    const pieceCells = names.map(() => []);
    first.forEach((p, i) => pieceCells[p].push(cells[i]));
    const order = NAMES.filter((nm) => names.includes(nm));
    const out = {
      rows,
      cols,
      cells,
      pieces: order.map((nm) => {
        const p = names.indexOf(nm);
        return { name: nm, digit: digitOf[p], cells: pieceCells[p] };
      }),
      marks: spots.map((s, k) => ({ r: cells[s.i][0], c: cells[s.i][1], n: k + 1, piece: names[s.piece] })),
      ways: count,
      code: digits,
      bounds,
      problems,
    };
    if (count > 1) problems.push({ level: "info", code: "pt-ways", ways: count });
    return out;
  }
  problems.push({ level: "error", code: "pt-no-shape" });
  return empty;
}
