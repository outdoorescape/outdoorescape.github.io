// Message jigsaw: a message or picture cut into pieces. Cut lines are drawn
// as SVG paths (mm); pieces can carry labels in a random order, so they can
// be spread across stations without giving the order away.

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

const f = (v) => +v.toFixed(2);

/**
 * One cut between (x1, y1) and (x2, y2), axis-aligned. With a tab, the
 * classic knob shape bulges to one side; `size` (the smaller side of a
 * piece) scales the knob so it stays round on long, flat pieces.
 * Returns the path's commands without the initial M.
 */
export function edgePath(x1, y1, x2, y2, { tab = true, flip = 1, size, rng = Math.random } = {}) {
  if (!tab) return `L${f(x2)},${f(y2)}`;
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  // Normal to the edge, to the side the knob goes.
  const nx = -uy * flip;
  const ny = ux * flip;
  const m = size ?? len;
  const j = () => (rng() - 0.5) * 0.08; // jitter, so no two knobs are alike
  const [a, b, c, d, e] = [j(), j(), j(), j(), j()];
  const t = 0.1;
  // [along the edge (mm), across it (in units of m)]
  const P = [
    [0.2 * len, a],
    [0.5 * len + (b + d) * m, -t + c],
    [0.5 * len + (-t + b) * m, t + c],
    [0.5 * len + (-2 * t + b - d) * m, 3 * t + c],
    [0.5 * len + (2 * t + b - d) * m, 3 * t + c],
    [0.5 * len + (t + b) * m, t + c],
    [0.5 * len + (b + d) * m, -t + c],
    [0.8 * len, e],
    [len, 0],
  ].map(([s, n]) => [x1 + ux * s + nx * n * m, y1 + uy * s + ny * n * m]);
  const pt = ([x, y]) => `${f(x)},${f(y)}`;
  return `C${pt(P[0])} ${pt(P[1])} ${pt(P[2])} C${pt(P[3])} ${pt(P[4])} ${pt(P[5])} C${pt(P[6])} ${pt(P[7])} ${pt(P[8])}`;
}

/** Random order of 1..n. */
function shuffledLabels(rng, n) {
  const a = Array.from({ length: n }, (_, i) => i + 1);
  for (let i = n - 1; i > 0; i--) {
    const k = Math.floor(rng() * (i + 1));
    [a[i], a[k]] = [a[k], a[i]];
  }
  return a;
}

/**
 * The cut layout for a width × height area (mm) in rows × cols pieces.
 * Returns { cuts: SVG path of the inner cuts, pieces: [{ row, col, x, y, w, h, label }],
 *           pieceW, pieceH, problems }.
 */
export function planJigsaw({ width, height, rows = 3, cols = 4, tabs = true, seed = 1 }) {
  const problems = [];
  rows = Math.max(1, Math.min(12, parseInt(rows, 10) || 1));
  cols = Math.max(1, Math.min(12, parseInt(cols, 10) || 1));
  const rng = mulberry32(seed * 7919);
  const pw = width / cols;
  const ph = height / rows;
  const size = Math.min(pw, ph);

  const parts = [];
  // Horizontal cuts, one per row boundary, edge by edge.
  for (let r = 1; r < rows; r++) {
    const y = r * ph;
    let d = `M0,${f(y)}`;
    for (let c = 0; c < cols; c++) {
      d += edgePath(c * pw, y, (c + 1) * pw, y, { tab: tabs, flip: rng() < 0.5 ? 1 : -1, size, rng });
    }
    parts.push(d);
  }
  // Vertical cuts.
  for (let c = 1; c < cols; c++) {
    const x = c * pw;
    let d = `M${f(x)},0`;
    for (let r = 0; r < rows; r++) {
      d += edgePath(x, r * ph, x, (r + 1) * ph, { tab: tabs, flip: rng() < 0.5 ? 1 : -1, size, rng });
    }
    parts.push(d);
  }

  const labels = shuffledLabels(rng, rows * cols);
  const pieces = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      pieces.push({ row: r, col: c, x: c * pw, y: r * ph, w: pw, h: ph, label: labels[r * cols + c] });
    }
  }

  if (rows * cols < 2) problems.push({ level: "error", code: "jigsaw-one-piece" });
  if (size < 18) problems.push({ level: "warning", code: "jigsaw-small", size: size.toFixed(0) });
  return { cuts: parts.join(" "), pieces, pieceW: pw, pieceH: ph, rows, cols, problems };
}

