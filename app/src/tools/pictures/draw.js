// Drawing a picture's emoji on a canvas, with the browser's own emoji font,
// for the puzzles that need its pixels: its outline, its shadow.

export const EMOJI_FONT = '"Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif';

/** A px × px canvas with the emoji drawn in the middle, filling most of it. */
export async function drawEmoji(emoji, px) {
  try {
    await document.fonts?.load?.(`${px}px ${EMOJI_FONT}`, emoji);
  } catch {
    // the font may not be a web font: draw with what there is
  }
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.font = `${Math.round(px * 0.84)}px ${EMOJI_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(emoji, px / 2, px / 2 + px * 0.04);
  return canvas;
}

/** The emoji's shadow: all black, as an image URL. mirror flips it sideways. */
export async function shadowOf(emoji, px, { mirror = false } = {}) {
  const art = await drawEmoji(emoji, px);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext("2d");
  if (mirror) {
    ctx.translate(px, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(art, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = "#111";
  ctx.fillRect(0, 0, px, px);
  return canvas.toDataURL("image/png");
}
