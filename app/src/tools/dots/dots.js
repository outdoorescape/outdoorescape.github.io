// Dot to dot: numbered dots round the outline of a picture of the next place.
// Joining them in order draws the place. The page draws the picture on a
// canvas; here are the outline and the dots, from its pixels.

export const LEVELS = { easy: 14, medium: 20, hard: 30 };

/** Which pixels the picture covers: 1 or 0 for each of the w × h pixels. */
export function maskFrom(data, w, h, threshold = 0.45) {
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = data[i * 4 + 3] > threshold * 255 ? 1 : 0;
  return mask;
}

/** The largest joined part of a mask (8-connected), alone in a new mask. */
export function largestPart(mask, w, h) {
  const label = new Int32Array(w * h);
  let best = 0;
  let bestSize = 0;
  let next = 0;
  const stack = [];
  for (let start = 0; start < w * h; start++) {
    if (!mask[start] || label[start]) continue;
    next++;
    let size = 0;
    stack.push(start);
    label[start] = next;
    while (stack.length) {
      const i = stack.pop();
      size++;
      const x = i % w;
      const y = (i - x) / w;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const j = ny * w + nx;
          if (mask[j] && !label[j]) {
            label[j] = next;
            stack.push(j);
          }
        }
    }
    if (size > bestSize) [best, bestSize] = [next, size];
  }
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = label[i] === best && best ? 1 : 0;
  return out;
}

// A square of side 2r + 1 round each pixel: any of it set (grow) or all of it (shrink).
function spread(mask, w, h, r, any) {
  const pass = (src, horizontal) => {
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let hit = any ? 0 : 1;
        for (let k = -r; k <= r; k++) {
          const xx = horizontal ? x + k : x;
          const yy = horizontal ? y : y + k;
          const v = xx >= 0 && yy >= 0 && xx < w && yy < h ? src[yy * w + xx] : 0;
          if (any ? v : !v) {
            hit = any ? 1 : 0;
            break;
          }
        }
        out[y * w + x] = hit;
      }
    return out;
  };
  return pass(pass(mask, true), false);
}

/**
 * The shape with its gaps narrower than about 2r closed (grown, then shrunk
 * back), so the outline goes round a bike's wheels, not between its spokes.
 */
export function closeGaps(mask, w, h, r) {
  if (r < 1) return mask;
  return spread(spread(mask, w, h, r, true), w, h, r, false);
}

// Clockwise on the page (y grows downwards): E, SE, S, SW, W, NW, N, NE.
const DIRS = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];

/**
 * The outer edge of the shape in a mask, clockwise from its top-left pixel
 * (Moore neighbour tracing): a list of [x, y] pixels, or [] if it's empty.
 */
export function traceOutline(mask, w, h) {
  const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] === 1;
  let first = -1;
  for (let i = 0; i < w * h; i++)
    if (mask[i]) {
      first = i;
      break;
    }
  if (first < 0) return [];
  const sx = first % w;
  const sy = (first - sx) / w;
  const out = [[sx, sy]];
  let x = sx;
  let y = sy;
  // Came in from the west: the first look is to the north-west's next.
  let dir = 6;
  let firstMove = -1;
  for (let steps = 0; steps < 4 * w * h; steps++) {
    let moved = -1;
    for (let k = 0; k < 8; k++) {
      const d = (dir + k) % 8;
      if (at(x + DIRS[d][0], y + DIRS[d][1])) {
        moved = d;
        break;
      }
    }
    if (moved < 0) return out; // a single pixel
    if (x === sx && y === sy && steps > 0 && moved === firstMove) break;
    if (firstMove < 0) firstMove = moved;
    x += DIRS[moved][0];
    y += DIRS[moved][1];
    if (!(x === sx && y === sy)) out.push([x, y]);
    dir = (moved + 6) % 8;
  }
  return out;
}

const segDist = (p, a, b) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};

// Douglas–Peucker on the open run points[i..j]: the indices kept between them.
function keep(points, i, j, eps, out) {
  let far = -1;
  let at = -1;
  for (let k = i + 1; k < j; k++) {
    const d = segDist(points[k], points[i], points[j]);
    if (d > far) [far, at] = [d, k];
  }
  if (far > eps) {
    keep(points, i, at, eps, out);
    out.push(at);
    keep(points, at, j, eps, out);
  }
}

/** A closed outline cut to its corners: points further than eps from the lines between them stay. */
export function simplify(points, eps) {
  if (points.length < 4) return points.slice();
  // Split the loop at the point furthest from the first.
  let far = 0;
  points.forEach((p, k) => {
    if (Math.hypot(p[0] - points[0][0], p[1] - points[0][1]) > Math.hypot(points[far][0] - points[0][0], points[far][1] - points[0][1])) far = k;
  });
  const loop = [...points, points[0]];
  const idx = [0];
  keep(loop, 0, far, eps, idx);
  idx.push(far);
  keep(loop, far, loop.length - 1, eps, idx);
  return idx.map((k) => points[k]);
}

/**
 * Exactly n dots on a closed outline, in its order: its sharpest corners
 * first (about two thirds of them, never two close together), then more in
 * the longest gaps along the outline.
 */
export function dotsOn(points, n) {
  const m = points.length;
  if (m <= n) return points.slice();
  const want = Math.max(3, Math.ceil(n * 0.65));
  let lo = 0;
  let hi = 200;
  let best = simplify(points, hi);
  for (let r = 0; r < 30; r++) {
    const eps = (lo + hi) / 2;
    const got = simplify(points, eps);
    if (got.length > want) lo = eps;
    else [hi, best] = [eps, got];
  }
  // Steps along the outline from dot to dot; corners nearer than this go.
  const minGap = m / (n * 2);
  const idx = [];
  for (const i of best.map((d) => points.indexOf(d)).sort((a, b) => a - b))
    if (!idx.length || i - idx[idx.length - 1] >= minGap) idx.push(i);
  while (idx.length > 1 && idx[0] + m - idx[idx.length - 1] < minGap) idx.pop();
  // Then the longest gap along the outline gets a dot in its middle.
  while (idx.length < n) {
    let longest = 0;
    let len = -1;
    for (let k = 0; k < idx.length; k++) {
      const gap = (idx[(k + 1) % idx.length] - idx[k] + m) % m || m;
      if (gap > len) [len, longest] = [gap, k];
    }
    idx.splice(longest + 1, 0, (idx[longest] + Math.floor(len / 2)) % m);
  }
  // Back in the loop's order, starting from wherever it wrapped.
  return idx.map((i) => points[i]);
}

/**
 * The puzzle from a picture's pixels (w × h RGBA). Returns { dots, box,
 * problems }: each dot { x, y, n, lx, ly } in pixels, with its number at
 * lx, ly outside the shape; dot 1 is the top one, and the numbers go
 * clockwise. box: the outline's bounds { x, y, w, h } in pixels.
 */
export function planDots(data, w, h, { level = "medium" } = {}) {
  const n = LEVELS[level] || LEVELS.medium;
  const mask = largestPart(closeGaps(maskFrom(data, w, h), w, h, Math.round(Math.min(w, h) * 0.035)), w, h);
  const outline = traceOutline(mask, w, h);
  if (outline.length < n * 2) return { dots: [], problems: [{ level: "error", code: "dt-no-picture" }] };
  let dots = dotsOn(outline, n);
  // Start from the top: dot 1 is the one nearest the top (then the leftmost).
  let top = 0;
  dots.forEach((d, k) => {
    if (d[1] < dots[top][1] || (d[1] === dots[top][1] && d[0] < dots[top][0])) top = k;
  });
  dots = [...dots.slice(top), ...dots.slice(0, top)];
  let x0 = w;
  let y0 = h;
  let x1 = 0;
  let y1 = 0;
  for (const [x, y] of outline) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  const size = Math.max(x1 - x0, y1 - y0, 1);
  const gap = size * 0.06;
  const inside = (x, y) => {
    const xi = Math.round(x);
    const yi = Math.round(y);
    return xi >= 0 && yi >= 0 && xi < w && yi < h && mask[yi * w + xi] === 1;
  };
  const out = dots.map(([x, y], k) => {
    const [px, py] = dots[(k - 1 + dots.length) % dots.length];
    const [nx, ny] = dots[(k + 1) % dots.length];
    // Across the outline here; the number goes on the side away from the shape.
    let ax = ny - py;
    let ay = -(nx - px);
    const len = Math.hypot(ax, ay) || 1;
    ax /= len;
    ay /= len;
    if (inside(x + ax * gap * 0.6, y + ay * gap * 0.6) && !inside(x - ax * gap * 0.6, y - ay * gap * 0.6)) [ax, ay] = [-ax, -ay];
    return { x, y, n: k + 1, lx: x + ax * gap, ly: y + ay * gap };
  });
  return { dots: out, box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, problems: [] };
}

// --- Hand-made drawings ---------------------------------------------------------

/** Whether a point is inside a closed outline (even–odd). */
export function insideOutline([x, y], outline) {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [xi, yi] = outline[i];
    const [xj, yj] = outline[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// The outline with a point every `step` along each side, its corners kept.
function densify(outline, step = 1) {
  const out = [];
  outline.forEach((a, k) => {
    const b = outline[(k + 1) % outline.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const parts = Math.max(1, Math.round(len / step));
    for (let j = 0; j < parts; j++) out.push(j ? [a[0] + ((b[0] - a[0]) * j) / parts, a[1] + ((b[1] - a[1]) * j) / parts] : a);
  });
  return out;
}

/**
 * The puzzle from a drawing (drawings.js): the same as planDots gives, in
 * the drawing's 100 × 100 box, with its details to draw as they are.
 */
export function planDrawingDots(drawing, { level = "medium" } = {}) {
  const n = LEVELS[level] || LEVELS.medium;
  if (!drawing?.outline?.length) return { dots: [], problems: [{ level: "error", code: "dt-no-picture" }] };
  const outline = drawing.outline;
  let dots = dotsOn(densify(outline), n);
  let top = 0;
  dots.forEach((d, k) => {
    if (d[1] < dots[top][1] - 1e-9 || (Math.abs(d[1] - dots[top][1]) < 1e-9 && d[0] < dots[top][0])) top = k;
  });
  dots = [...dots.slice(top), ...dots.slice(0, top)];
  const xs = outline.map((p) => p[0]);
  const ys = outline.map((p) => p[1]);
  const box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  const gap = 5.5;
  const out = dots.map(([x, y], k) => {
    const [px, py] = dots[(k - 1 + dots.length) % dots.length];
    const [nx, ny] = dots[(k + 1) % dots.length];
    let ax = ny - py;
    let ay = -(nx - px);
    const len = Math.hypot(ax, ay) || 1;
    ax /= len;
    ay /= len;
    // The number goes outside the drawing: across the outline if it can,
    // else (in a tight corner) whichever way round is clear.
    const tries = [[ax, ay], [-ax, -ay], ...Array.from({ length: 8 }, (_, j) => [Math.cos((j * Math.PI) / 4), Math.sin((j * Math.PI) / 4)])];
    const clear = ([dx, dy]) => !insideOutline([x + dx * gap, y + dy * gap], outline) && !insideOutline([x + dx * 2, y + dy * 2], outline);
    [ax, ay] = tries.find(clear) || tries.find(([dx, dy]) => !insideOutline([x + dx * gap, y + dy * gap], outline)) || tries[0];
    const r = (v) => Math.round(v * 100) / 100;
    return { x: r(x), y: r(y), n: k + 1, lx: r(x + ax * gap), ly: r(y + ay * gap) };
  });
  return { dots: out, box, details: drawing.details || [], outline, problems: [] };
}
