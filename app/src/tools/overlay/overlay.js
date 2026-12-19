// Two transparencies (visual cryptography): every pixel of the message
// becomes a 2x2 block with two black squares on each sheet. Background
// pixels get the same block on both sheets (half black when stacked);
// message pixels get opposite blocks (fully black when stacked). Each sheet
// alone is even noise and gives nothing away.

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

// The six ways to blacken two of four squares (top-left, top-right, bottom-left, bottom-right).
const PATTERNS = [
  [1, 1, 0, 0],
  [0, 0, 1, 1],
  [1, 0, 1, 0],
  [0, 1, 0, 1],
  [1, 0, 0, 1],
  [0, 1, 1, 0],
];

/**
 * bitmap: rows of booleans (true = message pixel).
 * Returns two sheets as rows of 0/1, twice the size in each direction.
 */
export function makeShares(bitmap, seed = 1) {
  const rng = mulberry32(seed * 7919);
  const h = bitmap.length;
  const w = bitmap[0]?.length || 0;
  const a = Array.from({ length: 2 * h }, () => new Uint8Array(2 * w));
  const b = Array.from({ length: 2 * h }, () => new Uint8Array(2 * w));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = PATTERNS[Math.floor(rng() * PATTERNS.length)];
      const q = bitmap[y][x] ? p.map((v) => 1 - v) : p;
      for (let i = 0; i < 4; i++) {
        const yy = 2 * y + (i >> 1);
        const xx = 2 * x + (i & 1);
        a[yy][xx] = p[i];
        b[yy][xx] = q[i];
      }
    }
  }
  return { a, b };
}

/** What the two sheets show stacked: black where either is black. */
export function stack(a, b) {
  return a.map((row, y) => row.map((v, x) => v | b[y][x]));
}

/** Mirror a sheet left to right (for printing a sheet that is flipped over). */
export function mirror(sheet) {
  return sheet.map((row) => Uint8Array.from(row).reverse());
}

/**
 * One SVG path for all black squares of a sheet, with runs along each row
 * merged, so the page stays light. size: square size in mm.
 */
export function sheetPath(sheet, size) {
  let d = "";
  sheet.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (!row[x]) {
        x++;
        continue;
      }
      let end = x;
      while (end < row.length && row[end]) end++;
      d += `M${(x * size).toFixed(2)} ${(y * size).toFixed(2)}h${((end - x) * size).toFixed(2)}v${size.toFixed(2)}h${(-(end - x) * size).toFixed(2)}z`;
      x = end;
    }
  });
  return d;
}
