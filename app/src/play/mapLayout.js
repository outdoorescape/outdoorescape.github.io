// The adventure map on the phone: the stations as stops on one winding trail
// that ends at the treasure, warm-ups on twigs off it, and a few hand-drawn
// bits of scenery in the empty places. The same game always draws the same map.

/** A small seeded random-number maker, so a game's map never changes. */
export function seeded(seed = "") {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// What grows around the trail, by the game's theme.
const SCENERY = {
  desert: ["dune", "rock", "cactus", "mountain", "palm"],
  sandstone: ["dune", "rock", "mountain", "cactus"],
  sun: ["dune", "palm", "rock", "cactus"],
  deadsea: ["dune", "mountain", "rock", "palm"],
  north: ["tree", "tree", "mountain", "rock", "flower"],
  flowers: ["flower", "flower", "tree", "rock"],
  coast: ["wave", "wave", "palm", "rock"],
  redsea: ["wave", "palm", "rock", "mountain"],
  night: ["star", "star", "mountain", "tree"],
};
export const sceneryKinds = (theme) => SCENERY[theme] || SCENERY.sandstone;

const r1 = (v) => Math.round(v * 10) / 10;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function cubicAt(a, c1, c2, b, t) {
  const u = 1 - t;
  return {
    x: u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x,
    y: u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * b.y,
  };
}

/**
 * The map for n stations, warm being the ones that are warm-ups. Returns
 * { stops (per station, in its own order), chest, mains, path, samples, cum,
 *   total, twigs: [{ i, d }], scenery: [{ kind, x, y, s, flip }], compass,
 *   width, height }.
 * The main stations and the chest lie on the trail, rows going back and forth,
 * starting on the reading side (the right, when rtl). cum[k]: how far along
 * the trail the k-th main stop is (cum[mains.length]: the chest = total).
 * A warm-up hangs below the main station it goes with (the one before it; at
 * the top: the first).
 */
export function trailLayout(n, warm = [], { rtl = false, width = 340, seed = "", theme = "" } = {}) {
  const rand = seeded(seed);
  const jit = (v) => (rand() * 2 - 1) * v;
  const mains = Array.from({ length: Math.max(0, n | 0) }, (_, i) => i).filter((i) => !warm.includes(i));
  const count = mains.length + 1;
  const per = count <= 4 ? Math.max(2, count) : 3;
  const drop = warm.length ? 62 : 0;
  const rowH = 96 + drop;
  const padX = 56;
  const top = 70;
  const step = (width - 2 * padX) / (per - 1);
  const side = (x) => (rtl ? width - x : x);

  // The stops on the trail: main stations, then the chest.
  const pts = [];
  for (let k = 0; k < count; k++) {
    const row = Math.floor(k / per);
    let col = k % per;
    if (row % 2) col = per - 1 - col;
    pts.push({ x: r1(side(padX + col * step) + jit(8)), y: r1(top + row * rowH + (col % 2 ? 12 : -2) + jit(8)), row, col });
  }
  const rows = Math.ceil(count / per);

  // The trail: one smooth line. Along a row it eases through the stops; at
  // the end of a row it swings out and comes back in under it.
  const heading = (row) => ((row % 2 ? -1 : 1) * (rtl ? -1 : 1));
  const tangent = (k) => {
    const p = pts[k];
    const prev = pts[k - 1], next = pts[k + 1];
    const endOfRow = !next || next.row !== p.row;
    const startOfRow = !prev || prev.row !== p.row;
    if (endOfRow || startOfRow) return { x: heading(p.row) * step * 0.9, y: 0 };
    return { x: (next.x - prev.x) / 2, y: (next.y - prev.y) / 2 };
  };
  const segs = [];
  for (let k = 1; k < count; k++) {
    const a = pts[k - 1], b = pts[k];
    let c1, c2;
    if (a.row !== b.row) {
      const out = heading(a.row) * padX * 0.85;
      c1 = { x: a.x + out, y: a.y };
      c2 = { x: b.x + out, y: b.y };
    } else {
      const ta = tangent(k - 1), tb = tangent(k);
      c1 = { x: a.x + ta.x / 3, y: a.y + ta.y / 3 };
      c2 = { x: b.x - tb.x / 3, y: b.y - tb.y / 3 };
    }
    segs.push([a, c1, c2, b]);
  }
  let path = count ? `M${pts[0].x} ${pts[0].y}` : "";
  for (const [, c1, c2, b] of segs) path += ` C${r1(c1.x)} ${r1(c1.y)} ${r1(c2.x)} ${r1(c2.y)} ${b.x} ${b.y}`;

  // How long the trail is up to each stop, measured on points along it.
  const samples = count ? [{ x: pts[0].x, y: pts[0].y, l: 0 }] : [];
  const cum = [0];
  for (const s of segs) {
    for (let j = 1; j <= 32; j++) {
      const q = cubicAt(...s, j / 32);
      const last = samples[samples.length - 1];
      samples.push({ x: q.x, y: q.y, l: last.l + dist(last, q) });
    }
    cum.push(samples[samples.length - 1].l);
  }
  const total = cum[cum.length - 1];

  const stops = new Array(mains.length);
  mains.forEach((i, k) => (stops[i] = { x: pts[k].x, y: pts[k].y }));
  const last = pts[count - 1];
  const chest = { x: last.x, y: last.y };

  // Warm-ups, side by side under their main station, moved in whole to stay on the map.
  const groups = new Map();
  for (const i of warm) {
    if (i < 0 || i >= n) continue;
    let from = -1;
    for (let j = i - 1; j >= 0 && from < 0; j--) if (!warm.includes(j)) from = j;
    for (let j = i + 1; j < n && from < 0; j++) if (!warm.includes(j)) from = j;
    groups.set(from, [...(groups.get(from) || []), i]);
  }
  const twigs = [];
  for (const [from, list] of groups) {
    const a = stops[from] || { x: width / 2, y: top - drop };
    const gap = 42, edge = 22, wide = (list.length - 1) * gap;
    const left = Math.min(width - edge - wide, Math.max(edge, a.x - wide / 2));
    list.forEach((i, j) => {
      const x = r1(left + j * gap);
      const y = r1(a.y + drop);
      stops[i] = { x, y };
      twigs.push({ i, d: `M${a.x} ${a.y + 19} Q${a.x} ${r1(y - 14)} ${x} ${r1(y - 14)}` });
    });
  }

  const height = Math.round(top + (rows - 1) * rowH + Math.max(drop, 30) + 28);
  // The compass in the top corner away from where the trail starts.
  const compass = { x: rtl ? 26 : width - 26, y: 30 };

  // Scenery in the empty places: clear of the trail, the stops, their names
  // and the compass.
  const busy = [...stops.filter(Boolean), chest];
  const clear = (p) =>
    p.x > 26 && p.x < width - 26 && p.y > 28 && p.y < height - 22 &&
    samples.every((s) => dist(s, p) > 24) &&
    busy.every((s) => dist(s, p) > 34 && !(Math.abs(s.x - p.x) < 44 && p.y > s.y && p.y - s.y < 46)) &&
    twigs.every((t) => { const s = stops[t.i]; return dist(s, p) > 34; }) &&
    dist(compass, p) > 34;
  const spots = [];
  for (let y = 20; y < height; y += 30)
    for (let x = 18; x < width; x += 34) spots.push({ x: x + jit(9), y: y + jit(9) });
  for (let k = spots.length - 1; k > 0; k--) {
    const j = Math.floor(rand() * (k + 1));
    [spots[k], spots[j]] = [spots[j], spots[k]];
  }
  const kinds = sceneryKinds(theme);
  const scenery = [];
  for (const p of spots) {
    if (scenery.length >= 10) break;
    if (!clear(p) || scenery.some((q) => dist(q, p) < 40)) continue;
    scenery.push({ kind: kinds[Math.floor(rand() * kinds.length)], x: r1(p.x), y: r1(p.y), s: r1(0.85 + rand() * 0.35), flip: rand() < 0.5 });
  }

  return { stops, chest, mains, path, samples, cum, total, twigs, scenery, compass, width, height };
}

/** The point the given distance along the trail. */
export function pointAt(map, len) {
  const s = map.samples;
  if (!s.length) return { x: 0, y: 0 };
  if (len <= 0) return { x: s[0].x, y: s[0].y };
  let lo = 0, hi = s.length - 1;
  if (len >= s[hi].l) return { x: s[hi].x, y: s[hi].y };
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (s[mid].l < len) lo = mid;
    else hi = mid;
  }
  const a = s[lo], b = s[hi];
  const t = (len - a.l) / (b.l - a.l || 1);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** The trail between two lengths along it, as an SVG path (for the leg ahead). */
export function legPath(map, from, to, step = 4) {
  if (!(to > from)) return "";
  const pts = [];
  for (let l = from; l < to; l += step) pts.push(pointAt(map, l));
  pts.push(pointAt(map, to));
  return pts.map((p, k) => `${k ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
}
