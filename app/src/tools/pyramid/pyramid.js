// Number pyramid: each brick holds the sum of the two bricks under it. Some
// bricks are filled in; the players work out the rest, and the brick at the
// top is the lock's code.
// Rows are counted from the bottom: rows[0] is the base, rows[n-1] the top.

export const LEVELS = ["easy", "medium", "hard"];
export const MIN_ROWS = 3;
export const MAX_ROWS = 6;
const MAX_BASE = 99;

function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffle = (list, rng) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** The whole pyramid from its base. */
export function build(base) {
  const rows = [base];
  while (rows.at(-1).length > 1) {
    const below = rows.at(-1);
    rows.push(below.slice(1).map((v, i) => below[i] + v));
  }
  return rows;
}

// How much each base brick counts in the top one: a row of Pascal's triangle.
function weights(n) {
  const k = n - 1;
  const row = [1];
  for (let i = 0; i < k; i++) row.push((row[i] * (k - i)) / (i + 1));
  return row;
}

/** The smallest and largest top a pyramid of n rows can have, base bricks 1 to 99. */
export const topRange = (n) => [2 ** (n - 1), 2 ** (n - 1) * MAX_BASE];

// A base whose pyramid has `top` at the top, its numbers as even as can be.
function baseFor(top, n, rng) {
  const w = weights(n);
  const avg = top / 2 ** (n - 1);
  for (let tries = 0; tries < 2000; tries++) {
    const spread = Math.max(1, Math.round(avg * 0.8));
    const base = w.map(() => Math.max(1, Math.min(MAX_BASE, Math.round(avg + (rng() * 2 - 1) * spread))));
    // An end brick (weight 1) makes up the difference.
    const end = rng() < 0.5 ? 0 : n - 1;
    const rest = base.reduce((sum, b, i) => (i === end ? sum : sum + b * w[i]), 0);
    base[end] = top - rest;
    if (base[end] >= 1 && base[end] <= MAX_BASE) return base;
  }
  return null;
}

/**
 * Fill in what follows from what is known, brick by brick: a brick is the sum
 * of the two under it, and one of those is the brick above less the other.
 * known: rows of numbers or null. Returns the rows as far as they go.
 */
export function propagate(known) {
  const rows = known.map((r) => [...r]);
  for (let changed = true; changed; ) {
    changed = false;
    for (let r = 1; r < rows.length; r++)
      for (let i = 0; i < rows[r].length; i++) {
        const [a, b, c] = [rows[r - 1][i], rows[r - 1][i + 1], rows[r][i]];
        const set = (row, j, v) => ((rows[row][j] = v), (changed = true));
        if (c == null && a != null && b != null) set(r, i, a + b);
        else if (c != null && a == null && b != null) set(r - 1, i, c - b);
        else if (c != null && a != null && b == null) set(r - 1, i + 1, c - a);
      }
  }
  return rows;
}
const solved = (rows) => rows.every((r) => r.every((v) => v != null));

export function planPyramid({ code = "", rows = 4, level = "medium", seed = 1 } = {}) {
  const problems = [];
  const n = Math.max(MIN_ROWS, Math.min(MAX_ROWS, parseInt(rows, 10) || 4));
  const digits = String(code).trim();
  const top = parseInt(digits, 10);
  if (!digits) problems.push({ level: "error", code: "py-empty" });
  else if (!/^\d+$/.test(digits)) problems.push({ level: "error", code: "py-digits" });
  else {
    const [lo, hi] = topRange(n);
    if (digits.startsWith("0")) problems.push({ level: "error", code: "py-zero" });
    else if (top < lo || top > hi) problems.push({ level: "error", code: "py-range", lo, hi, n });
  }
  if (problems.some((p) => p.level === "error")) return { rows: [], given: [], n, top: null, problems };

  const rng = mulberry32(seed * 104729 + n * 31 + top);
  const base = baseFor(top, n, rng);
  if (!base) return { rows: [], given: [], n, top: null, problems: [{ level: "error", code: "py-range", lo: topRange(n)[0], hi: topRange(n)[1], n }] };
  const full = build(base);
  // Which bricks are printed. The two under the top are never both printed
  // (the top would be a single sum): easy and medium print one of them, hard
  // neither. Easy: the base too, so it is all adding. Medium and hard: start
  // from every other brick and take bricks away, at random, while the rest
  // still lead step by step to every brick (medium stops two short).
  const keep = n > 2 && level !== "hard" ? `${n - 2},${Math.floor(rng() * 2)}` : null;
  const underTop = (r) => r === n - 2;
  const cells = full.flatMap((row, r) => row.map((_, i) => [r, i])).filter(([r]) => r < n - 1);
  const known = (set) => full.map((row, r) => row.map((v, i) => (set.has(`${r},${i}`) ? v : null)));
  let given = new Set(
    level === "easy" ? full[0].map((_, i) => `0,${i}`) : cells.filter(([r]) => !underTop(r)).map(([r, i]) => `${r},${i}`),
  );
  if (keep) given.add(keep);
  if (level !== "easy") {
    const goal = level === "medium" ? n + 2 : n;
    for (const [r, i] of shuffle(cells, rng)) {
      if (given.size <= goal) break;
      const k = `${r},${i}`;
      if (k === keep || !given.has(k)) continue;
      const without = new Set(given);
      without.delete(k);
      if (solved(propagate(known(without)))) given = without;
    }
  }
  return { rows: full, given: [...given], n, top, problems };
}
