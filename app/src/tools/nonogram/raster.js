// Drawing text into a grid of squares, using the browser's own fonts (so any
// language works): the text is drawn large on a canvas, and a square counts
// as filled when enough of it is covered.

const WEIGHTS = { thin: { font: 700, cover: 0.55 }, normal: { font: 800, cover: 0.42 }, bold: { font: 900, cover: 0.3 } };

export function rasterize(text, rows, cols, weight = "normal") {
  const S = 16; // canvas pixels per square
  const w = cols * S;
  const h = rows * S;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const { font, cover } = WEIGHTS[weight] || WEIGHTS.normal;
  const family = `"Arial", "Noto Sans Hebrew", "Assistant", sans-serif`;
  const body = String(text || "").trim();
  if (!body) return Array.from({ length: rows }, () => Array(cols).fill(0));
  ctx.direction = /[\u0590-\u05FF]/.test(body) ? "rtl" : "ltr";
  // Measure and draw with the same anchor: the left edge, whatever the direction.
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `${font} 100px ${family}`;
  const m = ctx.measureText(body);
  const tw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const th = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const scale = Math.min((w * 0.94) / tw, (h * 0.94) / th);
  ctx.font = `${font} ${100 * scale}px ${family}`;
  const m2 = ctx.measureText(body);
  const bw = m2.actualBoundingBoxLeft + m2.actualBoundingBoxRight;
  const bh = m2.actualBoundingBoxAscent + m2.actualBoundingBoxDescent;
  ctx.fillStyle = "#000";
  // Place the ink box in the middle.
  const x = (w - bw) / 2 + m2.actualBoundingBoxLeft;
  const y = (h - bh) / 2 + m2.actualBoundingBoxAscent;
  ctx.fillText(body, x, y);
  const data = ctx.getImageData(0, 0, w, h).data;
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => {
      let sum = 0;
      for (let yy = r * S; yy < (r + 1) * S; yy++) for (let xx = c * S; xx < (c + 1) * S; xx++) sum += data[(yy * w + xx) * 4 + 3];
      return sum / (S * S * 255) >= cover ? 1 : 0;
    }),
  );
}
