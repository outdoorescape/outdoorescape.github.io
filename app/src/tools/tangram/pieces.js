// The seven tangram pieces on a grid of small triangles: each unit square is
// cut by its two diagonals into four triangles (0 top, 1 right, 2 bottom,
// 3 left). In the classic square of side 4 every piece covers whole small
// triangles: a large triangle 16, the medium one, the square and the
// parallelogram 8 each, a small triangle 4; 64 in all. A piece may be turned
// a quarter at a time and flipped, and stays on the grid. The editor's
// planner and the phone's board (play/TangramView.vue) both use this; kept
// apart from the planner so the phone game doesn't load the solver.

// The classic square, side 4: each piece's corners.
const SQUARE = {
  L1: [[0, 0], [4, 0], [2, 2]],
  L2: [[0, 0], [2, 2], [0, 4]],
  M: [[4, 2], [4, 4], [2, 4]],
  S1: [[2, 2], [3, 3], [1, 3]],
  Q: [[2, 2], [3, 1], [4, 2], [3, 3]],
  S2: [[3, 1], [4, 0], [4, 2]],
  P: [[0, 4], [1, 3], [3, 3], [2, 4]],
};
// The seven pieces in a fixed order; the two large and the two small ones
// are alike (a kind each), so they carry the same digit.
export const NAMES = ["L1", "L2", "M", "Q", "P", "S1", "S2"];
export const KIND = { L1: "L", L2: "L", M: "M", Q: "Q", P: "P", S1: "S", S2: "S" };
export const KINDS = ["L", "M", "Q", "P", "S"];

// A small triangle's centre, from its square (r, c) and side t.
const CENTRE = [
  [0.5, 0.25],
  [0.75, 0.5],
  [0.5, 0.75],
  [0.25, 0.5],
];
export const centreOf = ([r, c, t]) => [c + CENTRE[t][0], r + CENTRE[t][1]]; // [x, y]
/** The small triangle whose centre this is. */
export function triAt(x, y) {
  const c = Math.floor(x);
  const r = Math.floor(y);
  const fx = Math.round((x - c) * 4) / 4;
  const fy = Math.round((y - r) * 4) / 4;
  const t = CENTRE.findIndex(([a, b]) => a === fx && b === fy);
  return [r, c, t];
}
/** A small triangle's three corners [x, y]: two corners of its square and the middle. */
export function cornersOf([r, c, t]) {
  const sq = [[c, r], [c + 1, r], [c + 1, r + 1], [c, r + 1]];
  return [sq[t], sq[(t + 1) % 4], [c + 0.5, r + 0.5]];
}

function inside([x, y], poly) {
  let yes = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) yes = !yes;
  }
  return yes;
}
function trisOf(poly) {
  const out = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let t = 0; t < 4; t++) if (inside(centreOf([r, c, t]), poly)) out.push([r, c, t]);
  return out;
}

const order = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
/** Moved so its top row and left column are 0, and sorted. */
export function norm(tris) {
  const r0 = Math.min(...tris.map(([r]) => r));
  const c0 = Math.min(...tris.map(([, c]) => c));
  return tris.map(([r, c, t]) => [r - r0, c - c0, t]).sort(order);
}
// A quarter turn clockwise (y down): (x, y) -> (-y, x); a flip: x -> -x.
export const turn = (tris) => tris.map((tr) => { const [x, y] = centreOf(tr); return triAt(-y + 8, x); });
export const flip = (tris) => tris.map((tr) => { const [x, y] = centreOf(tr); return triAt(-x + 8, y); });

/** The piece's distinct orientations on the grid (turned and flipped). */
export function orientationsOf(tris) {
  const seen = new Map();
  let cur = tris;
  for (let f = 0; f < 2; f++) {
    for (let k = 0; k < 4; k++) {
      const n = norm(cur);
      seen.set(JSON.stringify(n), n);
      cur = turn(cur);
    }
    cur = flip(cur);
  }
  return [...seen.values()];
}

export const PIECES = Object.fromEntries(NAMES.map((n) => [n, norm(trisOf(SQUARE[n]))]));
export const ORIENT = Object.fromEntries(NAMES.map((n) => [n, orientationsOf(PIECES[n])]));

const pt = ([x, y]) => `${Math.round(x * 4)},${Math.round(y * 4)}`;
/**
 * The outline of a set of small triangles, as closed loops of corners [x, y]
 * (the edges no two of its triangles share), straight runs joined.
 */
export function outlineOf(tris) {
  const count = new Map();
  const edges = [];
  for (const tr of tris) {
    const k = cornersOf(tr);
    for (let i = 0; i < 3; i++) {
      const a = k[i];
      const b = k[(i + 1) % 3];
      const id = [pt(a), pt(b)].sort().join("|");
      count.set(id, (count.get(id) || 0) + 1);
      edges.push([a, b, id]);
    }
  }
  const next = new Map();
  for (const [a, b, id] of edges) {
    if (count.get(id) !== 1) continue;
    if (!next.has(pt(a))) next.set(pt(a), []);
    next.get(pt(a)).push(b);
    if (!next.has(pt(b))) next.set(pt(b), []);
    next.get(pt(b)).push(a);
  }
  const loops = [];
  const used = new Set();
  const eid = (a, b) => [pt(a), pt(b)].sort().join("|");
  for (const [a, b, id] of edges) {
    if (count.get(id) !== 1 || used.has(id)) continue;
    const loop = [a];
    let prev = a;
    let cur = b;
    used.add(id);
    while (pt(cur) !== pt(a)) {
      loop.push(cur);
      const nb = next.get(pt(cur)).find((p) => !used.has(eid(cur, p)));
      if (!nb) break;
      used.add(eid(cur, nb));
      prev = cur;
      cur = nb;
    }
    void prev;
    // Join straight runs: drop corners where the line goes on.
    const kept = loop.filter((p, i) => {
      const a0 = loop[(i - 1 + loop.length) % loop.length];
      const b0 = loop[(i + 1) % loop.length];
      return Math.abs((p[0] - a0[0]) * (b0[1] - p[1]) - (p[1] - a0[1]) * (b0[0] - p[0])) > 1e-9;
    });
    loops.push(kept);
  }
  return loops;
}
export const pathOf = (tris, unit = 1) =>
  outlineOf(tris)
    .map((loop) => "M" + loop.map(([x, y]) => `${+(x * unit).toFixed(3)} ${+(y * unit).toFixed(3)}`).join("L") + "Z")
    .join("");

/** A piece laid as in the classic square (for the cut-out sheet and the legend). */
export const flatPiece = (name) => PIECES[name];

// Light colours that tell the pieces apart, on paper and on screen; alike
// pieces share theirs.
export const COLOURS = { L: "#f6d6c8", M: "#d7e8f5", Q: "#f8e6b8", P: "#e2f0cf", S: "#e6dcf2" };
