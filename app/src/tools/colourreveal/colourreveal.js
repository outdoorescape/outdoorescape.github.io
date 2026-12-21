// Colour and reveal: a grid of cells, and colouring the right ones shows a
// picture of the place to go to. By shape (colour every ● cell: any printer,
// one crayon) or by number (each number its colour, from a printed key).
// The picture is drawn on a canvas by the page; here are only the cells.

export const LEVELS = { easy: 12, medium: 16, hard: 20 };
export const MODES = ["shapes", "numbers"];
// The shapes of the cells not to colour, so the picture can't be seen at once.
const DECOYS = ["▲", "■", "◆"];

function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The cells of a picture: data is a px × px RGBA image (as a canvas gives
 * it), averaged into n × n cells. Each cell: { on, r, g, b } where on means
 * the picture covers most of it, and r, g, b is its colour.
 */
export function cellsFromPixels(data, px, n) {
  const cells = [];
  for (let row = 0; row < n; row++)
    for (let col = 0; col < n; col++) {
      const x0 = Math.floor((col * px) / n);
      const x1 = Math.floor(((col + 1) * px) / n);
      const y0 = Math.floor((row * px) / n);
      const y1 = Math.floor(((row + 1) * px) / n);
      let a = 0;
      let r = 0;
      let g = 0;
      let b = 0;
      let count = 0;
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const i = (y * px + x) * 4;
          const alpha = data[i + 3] / 255;
          a += alpha;
          r += data[i] * alpha;
          g += data[i + 1] * alpha;
          b += data[i + 2] * alpha;
          count++;
        }
      const on = count > 0 && a / count > 0.45;
      cells.push(on ? { on, r: r / a, g: g / a, b: b / a } : { on: false });
    }
  return cells;
}

/** The cells cut to the picture with a cell of margin: { cells, cols, rows }. */
export function trim(cells, n) {
  let top = n;
  let bottom = -1;
  let left = n;
  let right = -1;
  cells.forEach((c, i) => {
    if (!c.on) return;
    const row = Math.floor(i / n);
    const col = i % n;
    top = Math.min(top, row);
    bottom = Math.max(bottom, row);
    left = Math.min(left, col);
    right = Math.max(right, col);
  });
  if (bottom < 0) return { cells: [], cols: 0, rows: 0 };
  top = Math.max(0, top - 1);
  left = Math.max(0, left - 1);
  bottom = Math.min(n - 1, bottom + 1);
  right = Math.min(n - 1, right + 1);
  const out = [];
  for (let row = top; row <= bottom; row++) for (let col = left; col <= right; col++) out.push(cells[row * n + col]);
  return { cells: out, cols: right - left + 1, rows: bottom - top + 1 };
}

const dist = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
const lightness = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;

/**
 * At most k colours for the coloured cells (k-means, started from cells far
 * apart), the darkest first. Returns { palette: [[r,g,b]], index: [cell → k or -1] }.
 */
export function palette(cells, k, seed = 1) {
  const rng = mulberry32(seed * 104729 + 7);
  const points = cells.filter((c) => c.on).map((c) => [c.r, c.g, c.b]);
  if (!points.length) return { palette: [], index: cells.map(() => -1) };
  // Centres far apart from each other to start with.
  const centres = [points[Math.floor(rng() * points.length)]];
  while (centres.length < k) {
    let best = null;
    let far = -1;
    for (const p of points) {
      const d = Math.min(...centres.map((c) => dist(p, c)));
      if (d > far) [far, best] = [d, p];
    }
    // Colours closer than this are the same to a child with a crayon.
    if (far < 40 * 40) break;
    centres.push(best);
  }
  let assign = [];
  for (let round = 0; round < 12; round++) {
    assign = points.map((p) => {
      let j = 0;
      for (let c = 1; c < centres.length; c++) if (dist(p, centres[c]) < dist(p, centres[j])) j = c;
      return j;
    });
    centres.forEach((_, c) => {
      const mine = points.filter((_, i) => assign[i] === c);
      if (mine.length) centres[c] = [0, 1, 2].map((ch) => mine.reduce((s, p) => s + p[ch], 0) / mine.length);
    });
  }
  // The darkest first, and only colours some cell uses.
  const used = [...new Set(assign)].sort((x, y) => lightness(centres[x]) - lightness(centres[y]));
  const order = new Map(used.map((c, i) => [c, i]));
  let at = 0;
  const index = cells.map((c) => (c.on ? order.get(assign[at++]) : -1));
  return { palette: used.map((c) => centres[c].map(Math.round)), index };
}

/**
 * The puzzle from a picture's cells (n × n, as cellsFromPixels gives them).
 * shapes: { mode, cols, rows, marks: ["●" | decoy per cell], on: [bool] }
 * numbers: { mode, cols, rows, numbers: [1.. or null], palette, on }
 */
export function planReveal(cells, n, { mode = "shapes", colours = 4, seed = 1 } = {}) {
  const cut = trim(cells, n);
  if (!cut.cells.length) return { problems: [{ level: "error", code: "cr-no-picture" }], cols: 0, rows: 0, on: [] };
  const on = cut.cells.map((c) => c.on);
  const base = { cols: cut.cols, rows: cut.rows, on, problems: [] };
  if (mode === "numbers") {
    const p = palette(cut.cells, colours, seed);
    return { ...base, mode: "numbers", palette: p.palette, numbers: p.index.map((k) => (k < 0 ? null : k + 1)) };
  }
  const rng = mulberry32(seed * 7919 + 3);
  const marks = on.map((x) => (x ? "●" : DECOYS[Math.floor(rng() * DECOYS.length)]));
  return { ...base, mode: "shapes", marks };
}

/** "#rrggbb" for a palette colour. */
export const hex = (rgb) => "#" + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
