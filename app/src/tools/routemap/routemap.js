// A route drawn over a map: points kept as fractions of the map ({ x, y } in
// 0..1 from the top left), so they stay put whatever size the map prints at.

const f = (v) => +v.toFixed(2);
const clamp01 = (v) => Math.min(1, Math.max(0, +v || 0));

/** The points that make sense: numbers inside the map. */
export function cleanPoints(points) {
  return (Array.isArray(points) ? points : [])
    .filter((p) => p && Number.isFinite(+p.x) && Number.isFinite(+p.y))
    .map((p) => ({ x: clamp01(p.x), y: clamp01(p.y) }));
}

/**
 * The route as an SVG path through the points, on a width × height map.
 * smooth: a curve through every point (Catmull-Rom), else straight legs.
 */
export function routePath(points, width, height, smooth = false) {
  const P = cleanPoints(points).map((p) => [p.x * width, p.y * height]);
  if (P.length < 2) return "";
  const pt = ([x, y]) => `${f(x)},${f(y)}`;
  let d = `M${pt(P[0])}`;
  if (!smooth || P.length < 3) {
    for (const p of P.slice(1)) d += ` L${pt(p)}`;
    return d;
  }
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] || P[i];
    const p1 = P[i];
    const p2 = P[i + 1];
    const p3 = P[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${pt(c1)} ${pt(c2)} ${pt(p2)}`;
  }
  return d;
}

/**
 * What to draw at each point: the start, numbered stops on the way, and
 * the end (the ✗). A single point is just the ✗.
 */
export function routeMarks(points) {
  const P = cleanPoints(points);
  return P.map((p, i) => {
    if (i === P.length - 1) return { ...p, kind: "end", n: i };
    if (i === 0) return { ...p, kind: "start", n: 0 };
    return { ...p, kind: "stop", n: i };
  });
}

/** Index of the point within `tol` (fraction of the map) of (x, y), or -1. */
export function nearestPoint(points, x, y, tol = 0.03, aspect = 1) {
  let best = -1;
  let bestD = tol;
  cleanPoints(points).forEach((p, i) => {
    const d = Math.hypot((p.x - x) * aspect, p.y - y);
    if (d <= bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}

/** The route's length in map units, e.g. to tell how far it runs on paper. */
export function routeLength(points, width = 1, height = 1) {
  const P = cleanPoints(points);
  let len = 0;
  for (let i = 1; i < P.length; i++) len += Math.hypot((P[i].x - P[i - 1].x) * width, (P[i].y - P[i - 1].y) * height);
  return len;
}
