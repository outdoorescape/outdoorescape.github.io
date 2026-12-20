// Nonogram (picross): number clues for each row and column tell how long the
// runs of filled squares are; filling them in draws the picture, which shows
// the code. The solver works line by line, as a person does; when that isn't
// enough to finish, a few squares are given so there is one picture and no
// guessing.
import { mulberry32 } from "../lettermaze/maze.js";

export const FILLED = 1;
export const EMPTY = 0;
export const UNKNOWN = -1;

/** The runs of filled squares in a line of 0/1. */
export function clueOf(line) {
  const out = [];
  let run = 0;
  for (const v of line) {
    if (v === FILLED) run++;
    else if (run) out.push(run), (run = 0);
  }
  if (run) out.push(run);
  return out;
}

export const rowsOf = (grid) => grid;
export const colsOf = (grid) => grid[0].map((_, c) => grid.map((row) => row[c]));

/**
 * What a line's clue says about its squares, given what is known so far.
 * Returns the line with every square that all fitting placements agree on,
 * or null when nothing fits.
 */
export function solveLine(clue, cells) {
  const L = cells.length;
  const k = clue.length;
  // S[i][j]: squares i… can hold blocks j… .
  const S = Array.from({ length: L + 2 }, () => new Uint8Array(k + 1));
  for (let i = L; i >= 0; i--) {
    for (let j = k; j >= 0; j--) {
      if (i === L) {
        S[i][j] = j === k ? 1 : 0;
        continue;
      }
      let ok = cells[i] !== FILLED && S[i + 1][j];
      if (!ok && j < k) {
        const b = clue[j];
        if (i + b <= L && !cells.slice(i, i + b).includes(EMPTY)) {
          if (i + b === L) ok = j + 1 === k;
          else ok = cells[i + b] !== FILLED && S[i + b + 1][j + 1];
        }
      }
      S[i][j] = ok ? 1 : 0;
    }
  }
  if (!S[0][0]) return null;
  const canFill = new Uint8Array(L);
  const canEmpty = new Uint8Array(L);
  const R = Array.from({ length: L + 2 }, () => new Uint8Array(k + 1));
  R[0][0] = 1;
  for (let i = 0; i <= L; i++) {
    for (let j = 0; j <= k; j++) {
      if (!R[i][j] || i === L) continue;
      if (cells[i] !== FILLED && S[i + 1][j]) {
        R[i + 1][j] = 1;
        canEmpty[i] = 1;
      }
      if (j < k) {
        const b = clue[j];
        if (i + b > L || cells.slice(i, i + b).includes(EMPTY)) continue;
        if (i + b === L) {
          if (j + 1 === k) {
            R[L][k] = 1;
            for (let c = i; c < L; c++) canFill[c] = 1;
          }
        } else if (cells[i + b] !== FILLED && S[i + b + 1][j + 1]) {
          R[i + b + 1][j + 1] = 1;
          for (let c = i; c < i + b; c++) canFill[c] = 1;
          canEmpty[i + b] = 1;
        }
      }
    }
  }
  return cells.map((_, c) => (canFill[c] && canEmpty[c] ? UNKNOWN : canFill[c] ? FILLED : EMPTY));
}

/**
 * Solve by lines from the clues and any given squares. Returns the grid
 * (with UNKNOWN where line logic can't decide), or null on a contradiction.
 */
export function solve(rowClues, colClues, given = null) {
  const R = rowClues.length;
  const C = colClues.length;
  const grid = given ? given.map((row) => [...row]) : Array.from({ length: R }, () => Array(C).fill(UNKNOWN));
  let changed = true;
  while (changed) {
    changed = false;
    for (let r = 0; r < R; r++) {
      const line = solveLine(rowClues[r], grid[r]);
      if (!line) return null;
      for (let c = 0; c < C; c++) if (line[c] !== grid[r][c]) (grid[r][c] = line[c]), (changed = true);
    }
    for (let c = 0; c < C; c++) {
      const line = solveLine(colClues[c], grid.map((row) => row[c]));
      if (!line) return null;
      for (let r = 0; r < R; r++) if (line[r] !== grid[r][c]) (grid[r][c] = line[r]), (changed = true);
    }
  }
  return grid;
}

const unknowns = (grid) => grid.flatMap((row, r) => row.map((v, c) => (v === UNKNOWN ? [r, c] : null))).filter(Boolean);

/**
 * Plan a puzzle from a picture (rows of 0/1): clues, and the given squares
 * needed for a guess-free solve. { rowClues, colClues, given: [[r,c]], problems }
 */
export function planNonogram(picture, { seed = 1 } = {}) {
  const problems = [];
  const R = picture.length;
  const C = R ? picture[0].length : 0;
  const filled = picture.flat().filter((v) => v === FILLED).length;
  if (!R || !C || !filled) return { problems: [{ level: "error", code: "ng-empty" }], rowClues: [], colClues: [], given: [] };
  const rowClues = picture.map(clueOf);
  const colClues = colsOf(picture).map(clueOf);
  const rng = mulberry32(seed * 7919 + R * 31 + C);
  const start = Array.from({ length: R }, () => Array(C).fill(UNKNOWN));
  const given = [];
  let grid = solve(rowClues, colClues, start);
  // Reveal squares until line logic finishes the picture.
  while (unknowns(grid).length) {
    const open = unknowns(grid);
    // Prefer filled squares: they help more and look natural on the page.
    const filledOpen = open.filter(([r, c]) => picture[r][c] === FILLED);
    const from = filledOpen.length ? filledOpen : open;
    const [r, c] = from[Math.floor(rng() * from.length)];
    given.push([r, c]);
    start[r][c] = picture[r][c];
    grid = solve(rowClues, colClues, start);
  }
  if (filled / (R * C) > 0.75) problems.push({ level: "warning", code: "ng-dense" });
  if (given.length) problems.push({ level: "info", code: "ng-given", count: given.length });
  return { rowClues, colClues, given, problems, rows: R, cols: C };
}

/** Pictures are kept as text: one line per row, "#" filled and "." empty. */
export const pictureToText = (picture) => picture.map((row) => row.map((v) => (v ? "#" : ".")).join("")).join("\n");
export function textToPicture(text, rows, cols) {
  const lines = String(text || "").split("\n");
  return Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => (lines[r]?.[c] === "#" ? FILLED : EMPTY)));
}
