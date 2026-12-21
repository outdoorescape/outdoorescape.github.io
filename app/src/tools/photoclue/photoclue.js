// "Where is this?": a detail cropped from a photo of the next place, and
// optionally a few wider crops as hint cards. Crops are kept as fractions of
// the photo ({ x, y, w, h } in 0..1, from the top left), so they survive a
// change of photo size; pixel sizes come in only to keep shapes square.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Smallest crop side, as a fraction of the photo. */
export const MIN_CROP = 0.02;

/**
 * A crop made valid: inside the photo, not too small and, for a circle,
 * square in pixels (so it prints round). imgW/imgH: the photo in pixels.
 */
export function normalizeCrop(crop, imgW = 1, imgH = 1, shape = "rect") {
  let w = clamp(+crop.w || 0.2, MIN_CROP, 1);
  let h = clamp(+crop.h || 0.2, MIN_CROP, 1);
  if (shape === "circle") {
    // Square in pixels: the side is the crop's width, unless it doesn't fit.
    const side = Math.min(w * imgW, imgW, imgH);
    w = side / imgW;
    h = side / imgH;
  }
  const x = clamp(Number.isFinite(+crop.x) ? +crop.x : 0, 0, 1 - w);
  const y = clamp(Number.isFinite(+crop.y) ? +crop.y : 0, 0, 1 - h);
  return { x, y, w, h };
}

/**
 * The crop grown by `factor` about its centre, keeping its shape, then
 * moved back inside the photo. It never grows past the photo itself.
 */
export function expandCrop(crop, factor, imgW = 1, imgH = 1) {
  const most = Math.min(1 / crop.w, 1 / crop.h);
  const k = clamp(factor, 1, most);
  const w = crop.w * k;
  const h = crop.h * k;
  const cx = crop.x + crop.w / 2;
  const cy = crop.y + crop.h / 2;
  return {
    x: clamp(cx - w / 2, 0, 1 - w),
    y: clamp(cy - h / 2, 0, 1 - h),
    w,
    h,
  };
}

/**
 * The detail and the hint crops, from smallest to widest. The widest hint
 * shows most of the photo (`reach` of the largest crop of this shape);
 * the ones between grow evenly (geometrically) towards it.
 * Returns { crops: [{ x, y, w, h, factor }], problems }.
 */
export function planCrops({ crop, hints = 0, imgW = 1, imgH = 1, shape = "rect", reach = 0.85 }) {
  const problems = [];
  const base = normalizeCrop(crop, imgW, imgH, shape);
  const n = clamp(parseInt(hints, 10) || 0, 0, 5);
  const most = Math.min(1 / base.w, 1 / base.h);
  const top = Math.max(1, most * reach);
  const crops = [{ ...base, factor: 1 }];
  for (let i = 1; i <= n; i++) {
    const factor = Math.pow(top, i / n);
    crops.push({ ...expandCrop(base, factor, imgW, imgH), factor });
  }
  if (n && top < 1.5) problems.push({ level: "warning", code: "pc-crop-large" });
  return { crops, problems };
}

/**
 * Dots per inch a crop prints at: its width in the photo's pixels over its
 * printed width (mm).
 */
export function cropDpi(crop, imgW, printW) {
  if (!imgW || !printW) return 0;
  return (crop.w * imgW) / (printW / 25.4);
}

/**
 * A crop moved by a drag (dx, dy as fractions of the photo), or resized by
 * a corner ("nw" | "ne" | "sw" | "se"): the opposite corner stays put.
 * aspect (the photo's width / height) keeps the crop square in pixels.
 */
export function dragCrop(crop, mode, dx, dy, aspect = 0) {
  if (mode === "move") return { ...crop, x: clamp(crop.x + dx, 0, 1 - crop.w), y: clamp(crop.y + dy, 0, 1 - crop.h) };
  let { x, y, w, h } = crop;
  let x2 = x + w;
  let y2 = y + h;
  if (mode.includes("w")) x = clamp(x + dx, 0, x2 - MIN_CROP);
  if (mode.includes("e")) x2 = clamp(x2 + dx, x + MIN_CROP, 1);
  if (mode.includes("n")) y = clamp(y + dy, 0, y2 - MIN_CROP);
  if (mode.includes("s")) y2 = clamp(y2 + dy, y + MIN_CROP, 1);
  w = x2 - x;
  h = y2 - y;
  if (aspect) {
    // Square: the larger side wins, as far as the photo's edges allow.
    const roomW = mode.includes("w") ? x2 : 1 - x;
    const roomH = mode.includes("n") ? y2 : 1 - y;
    const side = Math.min(Math.max(w * aspect, h), roomW * aspect, roomH);
    w = side / aspect;
    h = side;
    if (mode.includes("w")) x = x2 - w;
    if (mode.includes("n")) y = y2 - h;
  }
  return { x, y, w, h };
}

/**
 * The most detailed square of a photo, to start the crop from: the one with
 * the most change between neighbouring pixels (edges, letters, patterns), not
 * a plain wall or sky. gray: w × h brightness values; side: the square's side
 * as a fraction of the photo's shorter side. Returns a crop { x, y, w, h }.
 */
export function detailCrop(gray, w, h, side = 0.3) {
  const s = Math.max(2, Math.round(Math.min(w, h) * side));
  // Change at each pixel, summed so that any square adds up at once.
  const sum = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      const v = gray[y * w + x];
      const dx = x + 1 < w ? Math.abs(gray[y * w + x + 1] - v) : 0;
      const dy = y + 1 < h ? Math.abs(gray[(y + 1) * w + x] - v) : 0;
      row += dx + dy;
      sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row;
    }
  }
  const area = (x, y) => sum[(y + s) * (w + 1) + x + s] - sum[y * (w + 1) + x + s] - sum[(y + s) * (w + 1) + x] + sum[y * (w + 1) + x];
  const step = Math.max(1, Math.round(s / 6));
  // The middle, unless somewhere has more to see.
  const mx = Math.max(0, Math.round((w - s) / 2));
  const my = Math.max(0, Math.round((h - s) / 2));
  let best = { x: mx, y: my, v: area(mx, my) * 1.05 };
  for (let y = 0; y + s <= h; y += step)
    for (let x = 0; x + s <= w; x += step) {
      const v = area(x, y);
      if (v > best.v) best = { x, y, v };
    }
  return { x: best.x / w, y: best.y / h, w: s / w, h: s / h };
}
