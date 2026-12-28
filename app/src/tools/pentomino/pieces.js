// The twelve pentominoes and their orientations: the editor's planner and
// the phone's board (play/PentominoView.vue) both use them. Kept apart from
// the planner so the phone game doesn't load the solver.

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

const cellsOf = (rows) => rows.flatMap((row, r) => [...row].flatMap((ch, c) => (ch === "X" ? [[r, c]] : [])));
export const norm = (cells) => {
  const r0 = Math.min(...cells.map(([r]) => r));
  const c0 = Math.min(...cells.map(([, c]) => c));
  return cells.map(([r, c]) => [r - r0, c - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};

/** The piece's distinct orientations (turned and flipped), each its squares from the top left. */
export function orientationsOf(cells) {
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
export const ORIENT = Object.fromEntries(NAMES.map((n) => [n, orientationsOf(PIECES[n])]));

/** A piece laid flat, wider than tall: for the cut-out sheet and the legend. */
export function flatPiece(name) {
  const o = ORIENT[name].find((cells) => {
    const w = Math.max(...cells.map(([, c]) => c)) + 1;
    const h = Math.max(...cells.map(([r]) => r)) + 1;
    return w >= h;
  });
  return o || PIECES[name];
}

// Light colours that tell neighbouring pieces apart, on paper and on screen.
export const COLOURS = { F: "#f6d6c8", I: "#d7e8f5", L: "#e2f0cf", N: "#f8e6b8", P: "#e6dcf2", T: "#cfeee8", U: "#f5d3df", V: "#e9e4cf", W: "#d4e2f8", X: "#fbe0c4", Y: "#dcefe0", Z: "#ecd8cc" };
