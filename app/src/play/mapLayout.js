// The adventure map on the phone: the stations as stops on a winding path,
// ending at the treasure. Rows go back and forth like a board game's track.

/**
 * Where each stop goes for n stations plus the treasure: { stops: [{ x, y }],
 * path, width, height }. Rows of up to perRow stops; the first row starts on
 * the reading side (the right, when rtl). path: an SVG path through them all,
 * curving at the ends of the rows.
 */
export function mapLayout(n, { perRow = 4, width = 340, rowH = 78, pad = 34, rtl = false } = {}) {
  const count = Math.max(0, n | 0) + 1;
  const per = Math.max(2, perRow);
  const rows = Math.ceil(count / per);
  const step = (width - 2 * pad) / (per - 1);
  const stops = [];
  for (let k = 0; k < count; k++) {
    const row = Math.floor(k / per);
    let col = k % per;
    // Every other row comes back the other way.
    if (row % 2 === 1) col = per - 1 - col;
    let x = pad + col * step;
    if (rtl) x = width - x;
    // A little up and down along a row, so it reads as a trail.
    // Room above for the walker's footprints.
    const y = pad + 14 + row * rowH + (col % 2 ? 10 : -4);
    stops.push({ x: Math.round(x * 10) / 10, y });
  }
  let path = "";
  stops.forEach((p, k) => {
    if (!k) {
      path = `M${p.x} ${p.y}`;
      return;
    }
    const q = stops[k - 1];
    if (Math.floor(k / per) !== Math.floor((k - 1) / per)) {
      // Down to the next row, round the end of this one.
      const out = (q.x > width / 2 ? 1 : -1) * pad * 0.9;
      path += ` C${q.x + out} ${q.y} ${p.x + out} ${p.y} ${p.x} ${p.y}`;
    } else {
      const mx = (q.x + p.x) / 2;
      path += ` Q${mx} ${(q.y + p.y) / 2 + 14} ${p.x} ${p.y}`;
    }
  });
  return { stops, path, width, height: pad * 2 + 14 + (rows - 1) * rowH + 10 };
}

/**
 * The trail with warm-ups as side branches: the main stations make the
 * trail; each warm-up hangs on a twig below the main station it goes with
 * and opens together with (the one before it; at the top: the first). Returns
 * mapLayout's fields, with stops for all n stations in their own order,
 * chest: the treasure's place, and twigs: [{ i, d }] an SVG path per warm-up.
 */
export function trailLayout(n, warm = [], { rowH = 78, perRow, ...opts } = {}) {
  const mains = Array.from({ length: n }, (_, i) => i).filter((i) => !warm.includes(i));
  const drop = warm.length ? 62 : 0;
  const per = perRow || (mains.length + 1 <= 5 ? mains.length + 1 : 4);
  const base = mapLayout(mains.length, { ...opts, perRow: per, rowH: rowH + drop });
  const stops = new Array(n);
  mains.forEach((i, k) => (stops[i] = base.stops[k]));
  const groups = new Map();
  for (const i of warm) {
    // Under the main station it goes with: the one before it, else the first.
    let from = -1;
    for (let j = i - 1; j >= 0 && from < 0; j--) if (!warm.includes(j)) from = j;
    for (let j = i + 1; j < n && from < 0; j++) if (!warm.includes(j)) from = j;
    groups.set(from, [...(groups.get(from) || []), i]);
  }
  const twigs = [];
  for (const [from, list] of groups) {
    const a = stops[from];
    // Side by side under it, the group moved in whole to stay on the map.
    const gap = 42, edge = 20, wide = (list.length - 1) * gap;
    const left = Math.min(base.width - edge - wide, Math.max(edge, a.x - wide / 2));
    list.forEach((i, j) => {
      const x = left + j * gap;
      const y = a.y + drop;
      stops[i] = { x: Math.round(x * 10) / 10, y };
      twigs.push({ i, d: `M${a.x} ${a.y + 19} Q${a.x} ${y - 14} ${x} ${y - 14}` });
    });
  }
  return { ...base, stops, chest: base.stops[mains.length], twigs, mains, height: base.height + drop };
}
