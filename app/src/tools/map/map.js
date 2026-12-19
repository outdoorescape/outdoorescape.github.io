// Coordinate map: a labelled grid (optionally over a picture) with the
// message's letters in random cells among decoy letters. A clue sheet lists
// the coordinates in order; reading the letters there spells the message.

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
const LETTERS = {
  he: [..."אבגדהוזחטיכלמנסעפצקרשת"],
  en: [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"],
};

/** Labels for n columns: latin (A, B, … Z, AA, AB, …), hebrew (א … ת) or numbers. */
export function columnLabels(kind, n) {
  if (kind === "numbers") return Array.from({ length: n }, (_, i) => String(i + 1));
  if (kind === "hebrew") return LETTERS.he.slice(0, n);
  return Array.from({ length: n }, (_, i) =>
    i < 26 ? LETTERS.en[i] : LETTERS.en[Math.floor(i / 26) - 1] + LETTERS.en[i % 26],
  );
}

/** A cell's coordinate as printed on the clue sheet: C4, ג4 or 3,4 (column, row). */
export function coordinate(kind, col, row) {
  const c = columnLabels(kind, col + 1)[col];
  return kind === "numbers" ? `${c},${row + 1}` : `${c}${row + 1}`;
}

/**
 * Plan the map.
 * fill: full (every cell has a letter) | half (about half the free cells) | none (message only).
 * reuse: a repeated letter may point to the same cell.
 * labels: latin | hebrew | numbers (columns; rows are always numbered).
 */
export function planMap({ message = "", rows = 8, cols = 8, fill = "full", reuse = false, labels = "latin", seed = 1 }) {
  const problems = [];
  rows = Math.max(2, Math.min(26, parseInt(rows, 10) || 8));
  cols = Math.max(2, Math.min(26, parseInt(cols, 10) || 8));
  if (labels === "hebrew" && cols > 22) {
    problems.push({ level: "error", code: "map-hebrew-cols" });
    return { problems };
  }
  const words = message
    .trim()
    .split(/\s+/)
    .map((w) => [...w.normalize("NFD").replace(/\p{M}/gu, "").toLocaleUpperCase("en")].filter((ch) => /[\p{L}\p{N}]/u.test(ch)))
    .filter((w) => w.length);
  if (!words.length) {
    problems.push({ level: "error", code: "no-message" });
    return { problems };
  }
  const rtl = HEBREW.test(message);
  const rng = mulberry32(seed * 7919);
  const letters = words.flat();
  const grid = Array.from({ length: rows }, () => Array(cols).fill(null));

  // Free cells in random order; the message takes the first ones.
  const cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push([r, c]);
  for (let i = cells.length - 1; i > 0; i--) {
    const k = Math.floor(rng() * (i + 1));
    [cells[i], cells[k]] = [cells[k], cells[i]];
  }
  const needed = reuse ? new Set(letters).size : letters.length;
  if (needed > cells.length) {
    problems.push({ level: "error", code: "map-too-small", need: needed, cells: cells.length });
    return { problems };
  }

  const used = new Map(); // letter -> cell, when reusing
  let next = 0;
  const placed = words.map((word) =>
    word.map((ch) => {
      if (reuse && used.has(ch)) return { char: ch, ...used.get(ch) };
      const [r, c] = cells[next++];
      grid[r][c] = ch;
      if (reuse) used.set(ch, { r, c });
      return { char: ch, r, c };
    }),
  );

  // Decoys: letters of the message's script, and digits if the message has any.
  const pool = [...LETTERS[rtl ? "he" : "en"], ...(letters.some((ch) => /\d/.test(ch)) ? [..."0123456789"] : [])];
  for (const [r, c] of cells.slice(next)) {
    if (fill === "none" || (fill === "half" && rng() < 0.5)) continue;
    grid[r][c] = pool[Math.floor(rng() * pool.length)];
  }

  const clues = placed.map((word) => word.map((l) => ({ ...l, coord: coordinate(labels, l.c, l.r) })));
  // Too few decoys make the message's cells stand out.
  const shown = grid.flat().filter(Boolean).length;
  if (fill !== "none" && shown < letters.length * 2) problems.push({ level: "warning", code: "map-few-decoys" });
  return { problems, rows, cols, grid, rtl, clues, labels: columnLabels(labels, cols), labelKind: labels };
}
