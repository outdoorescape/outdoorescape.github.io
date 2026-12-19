// Browser-only: turn a short message into a grid of on/off pixels by drawing
// it on a hidden canvas.
import { fitMessage } from "./fitText.js";

const FONT = '"Frank Ruhl Libre", "David", serif';
const OVERSAMPLE = 6;

/**
 * cols x rows pixels; the message is wrapped and sized to fill ~90% of them.
 * Returns rows of booleans (true = ink).
 */
export async function rasterizeText(text, cols, rows, { rtl = true, weight = 700, fill = 0.9, thicken = 0.05 } = {}) {
  await document.fonts.load(`${weight} 20px ${FONT}`, text);
  const fit = fitMessage(text, cols * fill, rows * fill, { charW: 0.62, lineH: 1.15 });
  const k = OVERSAMPLE;
  const canvas = document.createElement("canvas");
  canvas.width = cols * k;
  canvas.height = rows * k;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.font = `${weight} ${fit.size * k}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.direction = rtl ? "rtl" : "ltr";
  const lh = fit.size * 1.15 * k;
  const top = (rows * k) / 2 - ((fit.lines.length - 1) * lh) / 2;
  // Coarse pixels lose thin strokes, so outline the letters to thicken them.
  ctx.strokeStyle = "#000";
  ctx.lineJoin = "round";
  ctx.lineWidth = fit.size * k * thicken;
  fit.lines.forEach((line, i) => {
    ctx.fillText(line, (cols * k) / 2, top + i * lh);
    if (thicken) ctx.strokeText(line, (cols * k) / 2, top + i * lh);
  });

  const data = ctx.getImageData(0, 0, cols * k, rows * k).data;
  const out = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) {
      let sum = 0;
      for (let dy = 0; dy < k; dy++) {
        for (let dx = 0; dx < k; dx++) sum += data[((y * k + dy) * cols * k + (x * k + dx)) * 4 + 3];
      }
      row.push(sum / (k * k * 255) > 0.4);
    }
    out.push(row);
  }
  return out;
}
