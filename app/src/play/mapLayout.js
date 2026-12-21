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
