// Sudoku with marked squares: a puzzle with exactly one solution, and a few
// empty squares labelled A, B, C… whose digits, in label order, are the code
// for a lock. Sizes 4×4 (boxes of 2×2), 6×6 (2×3) and 9×9 (3×3).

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

function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Box size [rows, cols] for a grid size. */
export const BOXES = { 4: [2, 2], 6: [2, 3], 9: [3, 3] };

/** How many digits are given, per size and level. */
export const GIVENS = {
  4: { easy: 8, medium: 6, hard: 5 },
  6: { easy: 18, medium: 14, hard: 11 },
  9: { easy: 36, medium: 30, hard: 25 },
};

export const LABELS = "ABCDEFGH";

const popcount = (v) => {
  let c = 0;
  for (; v; v &= v - 1) c++;
  return c;
};

/** Row, column and box of every cell. */
function units(size) {
  const [br, bc] = BOXES[size];
  return Array.from({ length: size * size }, (_, i) => {
    const r = Math.floor(i / size);
    const c = i % size;
    return { r, c, b: Math.floor(r / br) * (size / bc) + Math.floor(c / bc) };
  });
}

/**
 * Count solutions (up to `limit`) of a grid (flat array, 0 = empty).
 * Returns { count, solution } with the first solution found.
 */
export function solve(grid, size, limit = 2) {
  const U = units(size);
  const full = (1 << size) - 1;
  const rows = Array(size).fill(0);
  const cols = Array(size).fill(0);
  const boxes = Array(size).fill(0);
  const g = [...grid];
  for (let i = 0; i < g.length; i++) {
    if (!g[i]) continue;
    const bit = 1 << (g[i] - 1);
    const { r, c, b } = U[i];
    if ((rows[r] | cols[c] | boxes[b]) & bit) return { count: 0, solution: null };
    rows[r] |= bit;
    cols[c] |= bit;
    boxes[b] |= bit;
  }
  let count = 0;
  let solution = null;
  const rec = () => {
    // The empty cell with the fewest options.
    let best = -1;
    let bestFree = 0;
    let bestN = 99;
    for (let i = 0; i < g.length; i++) {
      if (g[i]) continue;
      const { r, c, b } = U[i];
      const free = full & ~(rows[r] | cols[c] | boxes[b]);
      const n = popcount(free);
      if (n < bestN) {
        best = i;
        bestN = n;
        bestFree = free;
        if (n <= 1) break;
      }
    }
    if (best < 0) {
      if (!solution) solution = [...g];
      return ++count >= limit;
    }
    const { r, c, b } = U[best];
    for (let v = bestFree; v; v &= v - 1) {
      const bit = v & -v;
      g[best] = 31 - Math.clz32(bit) + 1;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;
      const stop = rec();
      rows[r] &= ~bit;
      cols[c] &= ~bit;
      boxes[b] &= ~bit;
      g[best] = 0;
      if (stop) return true;
    }
    return false;
  };
  rec();
  return { count, solution };
}

/** A random complete grid. */
export function fullGrid(size, rng) {
  const U = units(size);
  const g = Array(size * size).fill(0);
  const ok = (i, v) =>
    g.every((w, j) => w !== v || (U[j].r !== U[i].r && U[j].c !== U[i].c && U[j].b !== U[i].b));
  const rec = (i) => {
    if (i === g.length) return true;
    for (const v of shuffle(Array.from({ length: size }, (_, k) => k + 1), rng)) {
      if (!ok(i, v)) continue;
      g[i] = v;
      if (rec(i + 1)) return true;
      g[i] = 0;
    }
    return false;
  };
  rec(0);
  return g;
}

/** Is a complete grid a valid sudoku? */
export function isValid(grid, size) {
  const U = units(size);
  const seen = new Set();
  for (let i = 0; i < grid.length; i++) {
    const v = grid[i];
    if (!(v >= 1 && v <= size)) return false;
    for (const key of [`r${U[i].r}:${v}`, `c${U[i].c}:${v}`, `b${U[i].b}:${v}`]) {
      if (seen.has(key)) return false;
      seen.add(key);
    }
  }
  return true;
}

/**
 * Empty squares one by one (in 180° symmetric pairs while that works) as
 * long as the puzzle keeps a single solution, down to `target` givens.
 */
export function makePuzzle(size, target, rng) {
  const solution = fullGrid(size, rng);
  const puzzle = [...solution];
  const last = size * size - 1;
  let givens = size * size;
  for (const i of shuffle(Array.from({ length: size * size }, (_, k) => k), rng)) {
    if (givens <= target) break;
    if (!puzzle[i]) continue;
    const pair = [...new Set([i, last - i])].filter((k) => puzzle[k]);
    const tryCells = givens - pair.length >= target ? pair : [i];
    const saved = tryCells.map((k) => puzzle[k]);
    tryCells.forEach((k) => (puzzle[k] = 0));
    if (solve(puzzle, size, 2).count === 1) givens -= tryCells.length;
    else tryCells.forEach((k, j) => (puzzle[k] = saved[j]));
  }
  // Then single squares, wherever the pairs got stuck.
  for (const i of shuffle(Array.from({ length: size * size }, (_, k) => k), rng)) {
    if (givens <= target) break;
    if (!puzzle[i]) continue;
    const v = puzzle[i];
    puzzle[i] = 0;
    if (solve(puzzle, size, 2).count === 1) givens--;
    else puzzle[i] = v;
  }
  return { puzzle, solution, givens };
}

/**
 * Pick the code squares among the empty ones. With `digits`, square k must
 * hold digits[k] in the solution; otherwise `count` squares anywhere. The
 * squares are spread out: different rows, columns and boxes where possible.
 * Returns the cell indexes, or null if it can't be done.
 */
export function pickMarks(puzzle, solution, size, { count = 4, digits = null }, rng) {
  const U = units(size);
  const empty = shuffle(
    puzzle.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0),
    rng,
  );
  const n = digits ? digits.length : count;
  const chosen = [];
  for (let k = 0; k < n; k++) {
    const options = empty.filter((i) => !chosen.includes(i) && (!digits || solution[i] === digits[k]));
    if (!options.length) return null;
    // A random code avoids repeating a digit while it can.
    const clash = (i) =>
      chosen.reduce(
        (s, j) => s + (U[i].r === U[j].r) + (U[i].c === U[j].c) + (U[i].b === U[j].b) + (!digits && solution[i] === solution[j]) * 4,
        0,
      );
    options.sort((x, y) => clash(x) - clash(y));
    chosen.push(options[0]);
  }
  return chosen;
}

/**
 * Plan the puzzle.
 * size: 4 | 6 | 9; level: easy | medium | hard;
 * codeLength: how many marked squares; code: a wanted code ("" = any).
 */
export function planNumberPuzzle({ size = 6, level = "medium", codeLength = 4, code = "", seed = 1 }) {
  const problems = [];
  size = [4, 6, 9].includes(+size) ? +size : 6;
  const wanted = String(code || "").replace(/\s+/g, "");
  let digits = null;
  if (wanted) {
    if (!/^\d+$/.test(wanted)) problems.push({ level: "error", code: "np-code-not-digits" });
    else {
      digits = [...wanted].map(Number);
      const bad = [...new Set(digits.filter((d) => d < 1 || d > size))];
      if (bad.length) problems.push({ level: "error", code: "np-code-digit", digits: bad.join(", "), size });
      if (digits.length > LABELS.length) problems.push({ level: "error", code: "np-code-long", max: LABELS.length });
      const most = Math.max(...digits.map((d) => digits.filter((e) => e === d).length));
      if (most > size) problems.push({ level: "error", code: "np-code-repeat", size });
    }
  }
  const count = digits ? digits.length : Math.min(LABELS.length, Math.max(0, parseInt(codeLength, 10) || 0));
  if (problems.length) return { problems, size };

  const target = (GIVENS[size] || GIVENS[6])[level] ?? GIVENS[size].medium;
  const rng = mulberry32(seed * 7907 + size);
  // A wanted code may need a few puzzles before one has empty squares with
  // the right digits (e.g. the same digit many times).
  for (let attempt = 0; attempt < 25; attempt++) {
    const { puzzle, solution, givens } = makePuzzle(size, target, rng);
    const marks = count ? pickMarks(puzzle, solution, size, { count, digits }, rng) : [];
    if (!marks) continue;
    if (givens > target + Math.max(2, size / 2)) problems.push({ level: "warning", code: "np-givens", givens, target });
    return {
      problems,
      size,
      box: BOXES[size],
      puzzle,
      solution,
      givens,
      marks: marks.map((cell, k) => ({ cell, label: LABELS[k], digit: solution[cell] })),
      code: marks.map((cell) => solution[cell]).join(""),
    };
  }
  problems.push({ level: "error", code: digits ? "np-code-impossible" : "np-few-empty", count });
  return { problems, size };
}
