// Finding the camera grille's poster in a camera frame, so the phone can lay
// its mask on it by itself. The poster has a solid black square at each
// corner; in a frame those are the only dark blobs that are square and solid
// (letters have holes and strokes, the grid lines make one big thin blob).
// Four of them that make a believable quadrilateral are the poster's corners;
// from them, a homography maps any point of the poster onto the frame.

/**
 * Dark pixels of a frame (RGBA, width × height) as 1s: darker than most of
 * their neighbourhood, or dark outright. A local threshold copes with shade
 * across the poster; the outright one with squares bigger than the window.
 */
export function darkMask({ data, width, height }) {
  const n = width * height;
  const lum = new Uint8Array(n);
  let total = 0;
  for (let i = 0, p = 0; p < n; i += 4, p++) {
    const v = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
    lum[p] = v;
    total += v;
  }
  const mean = total / n;
  // Sums over any rectangle, from an integral image.
  const W = width + 1;
  const sum = new Float64Array(W * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += lum[y * width + x];
      sum[(y + 1) * W + x + 1] = sum[y * W + x + 1] + row;
    }
  }
  const r = Math.max(4, Math.round(width / 10));
  const out = new Uint8Array(n);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(height, y + r + 1);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(width, x + r + 1);
      const local = (sum[y1 * W + x1] - sum[y0 * W + x1] - sum[y1 * W + x0] + sum[y0 * W + x0]) / ((y1 - y0) * (x1 - x0));
      const v = lum[y * width + x];
      out[y * width + x] = v < local * 0.72 || v < mean * 0.4 ? 1 : 0;
    }
  }
  return out;
}

/** Connected dark blobs: { area, x0, y0, x1, y1, cx, cy } each. */
export function blobs(mask, width, height, minArea = 8) {
  const seen = new Uint8Array(mask.length);
  const stack = new Int32Array(mask.length);
  const found = [];
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue;
    let top = 0;
    stack[top++] = start;
    seen[start] = 1;
    let area = 0, sx = 0, sy = 0, x0 = width, y0 = height, x1 = 0, y1 = 0;
    while (top) {
      const p = stack[--top];
      const x = p % width;
      const y = (p - x) / width;
      area++;
      sx += x;
      sy += y;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (x > 0 && mask[p - 1] && !seen[p - 1]) (seen[p - 1] = 1), (stack[top++] = p - 1);
      if (x < width - 1 && mask[p + 1] && !seen[p + 1]) (seen[p + 1] = 1), (stack[top++] = p + 1);
      if (y > 0 && mask[p - width] && !seen[p - width]) (seen[p - width] = 1), (stack[top++] = p - width);
      if (y < height - 1 && mask[p + width] && !seen[p + width]) (seen[p + width] = 1), (stack[top++] = p + width);
    }
    if (area >= minArea) found.push({ area, x0, y0, x1, y1, cx: sx / area + 0.5, cy: sy / area + 0.5 });
  }
  return found;
}

/** Blobs that could be a printed solid square, seen at a slant. */
export function squarish(list) {
  return list.filter((b) => {
    const w = b.x1 - b.x0 + 1;
    const h = b.y1 - b.y0 + 1;
    return w / h > 0.55 && w / h < 1.8 && b.area / (w * h) > 0.68;
  });
}

const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Four points as [top-left, top-right, bottom-left, bottom-right] (an upright phone). */
export function orderCorners(pts) {
  const byY = [...pts].sort((a, b) => a.y - b.y);
  const [tl, tr] = byY.slice(0, 2).sort((a, b) => a.x - b.x);
  const [bl, br] = byY.slice(2).sort((a, b) => a.x - b.x);
  return [tl, tr, bl, br];
}

/**
 * The poster's four corner squares among a frame's blobs, or null.
 * markShare: a corner square's side over the poster's side (MARK / total).
 */
export function pickCorners(list, markShare) {
  const cands = squarish(list).sort((a, b) => b.area - a.area).slice(0, 12);
  let best = null;
  const n = cands.length;
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++)
      for (let c = b + 1; c < n; c++)
        for (let d = c + 1; d < n; d++) {
          const four = [cands[a], cands[b], cands[c], cands[d]];
          const areas = four.map((q) => q.area);
          if (Math.max(...areas) > 3.5 * Math.min(...areas)) continue;
          const [tl, tr, bl, br] = orderCorners(four.map((q) => ({ x: q.cx, y: q.cy, area: q.area })));
          // Convex, and in this order round: tl → tr → br → bl.
          const ring = [tl, tr, br, bl];
          let sign = 0;
          let convex = true;
          for (let i = 0; i < 4; i++) {
            const s = Math.sign(cross(ring[i], ring[(i + 1) % 4], ring[(i + 2) % 4]));
            if (!s || (sign && s !== sign)) convex = false;
            sign = s;
          }
          if (!convex) continue;
          const top = dist(tl, tr), bottom = dist(bl, br), left = dist(tl, bl), right = dist(tr, br);
          if (Math.max(top, bottom) > 1.8 * Math.min(top, bottom) || Math.max(left, right) > 1.8 * Math.min(left, right)) continue;
          const side = (top + bottom + left + right) / 4;
          if (Math.max(top, bottom) > 2 * Math.max(left, right) || Math.max(left, right) > 2 * Math.max(top, bottom)) continue;
          // The squares' size must suit the poster's: a square's side is
          // markShare of the poster's (from centre to centre, a bit less).
          const sq = Math.sqrt(areas.reduce((s, x) => s + x, 0) / 4);
          const share = sq / (side / (1 - markShare));
          if (share < markShare * 0.45 || share > markShare * 2) continue;
          const score = top * left;
          if (!best || score > best.score) best = { score, corners: [tl, tr, bl, br] };
        }
  return best ? best.corners.map(({ x, y }) => ({ x, y })) : null;
}

/** The 3 × 3 homography (as 9 numbers, h33 = 1) taking src[i] to dst[i]. */
export function homography(src, dst) {
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i];
    const { x: u, y: v } = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  // Gaussian elimination with partial pivoting.
  for (let col = 0; col < 8; col++) {
    let piv = col;
    for (let r = col + 1; r < 8; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
    if (Math.abs(A[piv][col]) < 1e-12) return null;
    [A[col], A[piv]] = [A[piv], A[col]];
    [b[col], b[piv]] = [b[piv], b[col]];
    for (let r = 0; r < 8; r++) {
      if (r === col) continue;
      const f = A[r][col] / A[col][col];
      for (let k = col; k < 8; k++) A[r][k] -= f * A[col][k];
      b[r] -= f * b[col];
    }
  }
  return [...b.map((v, i) => v / A[i][i]), 1];
}

export function project(H, x, y) {
  const w = H[6] * x + H[7] * y + H[8];
  return { x: (H[0] * x + H[1] * y + H[2]) / w, y: (H[3] * x + H[4] * y + H[5]) / w };
}

/**
 * Where the poster is in a frame: the homography from poster units (the
 * grid's whole square, corners included, `total` units across, corner squares
 * `mark` units) to the frame's pixels, or null when it isn't seen.
 */
export function findPoster(img, { total, mark }) {
  const mask = darkMask(img);
  const corners = pickCorners(blobs(mask, img.width, img.height), mark / total);
  if (!corners) return null;
  const c = mark / 2;
  const far = total - mark / 2;
  const src = [{ x: c, y: c }, { x: far, y: c }, { x: c, y: far }, { x: far, y: far }];
  const H = homography(src, corners);
  return H ? { H, corners } : null;
}
