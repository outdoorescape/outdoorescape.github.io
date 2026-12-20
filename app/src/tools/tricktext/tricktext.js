// Trick text: a message printed so it can't be read the usual way.
// mirror: left and right swapped; read it in a mirror (a phone's selfie camera
//   works too) or from the back of the page held up to a window.
// flip: upside down and mirrored; a mirror held along the top edge reads it.
// tilt: squeezed and stretched along the page, so it looks like stripes; lift
//   the page to eye level and look along it from the bottom edge.
export const MODES = ["mirror", "flip", "tilt"];
export const MAX_LINES = 6;
export const MAX_CHARS = 40;

/** The message's lines, and what's wrong with it. */
export function planTrickText({ message = "", mode = "mirror" }) {
  const problems = [];
  const lines = String(message)
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) problems.push({ level: "error", code: "tt-no-message" });
  if (lines.length > MAX_LINES) problems.push({ level: "error", code: "tt-too-many-lines", max: MAX_LINES });
  const longest = Math.max(0, ...lines.map((l) => [...l].length));
  if (longest > MAX_CHARS) problems.push({ level: "error", code: "tt-too-long", max: MAX_CHARS });
  // Stretched letters need room: long lines get too thin to read.
  if (mode === "tilt" && longest > 14) problems.push({ level: "warning", code: "tt-tilt-long" });
  if (mode === "tilt" && lines.length > 3) problems.push({ level: "warning", code: "tt-tilt-lines" });
  return { lines, longest, problems };
}

/**
 * The size of each line when tilted: lines share the page's height, and each
 * letter is about `stretch` times taller than wide, so face on the page shows
 * thin stripes. Looking along the page at a low angle squeezes them back.
 */
export const STRETCH = 10;
export function tiltBands({ lines, width, height, gap = 8 }) {
  const n = Math.max(1, lines.length);
  const band = (height - gap * (n - 1)) / n;
  return lines.map((text, i) => {
    const chars = Math.max(1, [...text].length);
    // The letters' own height is about half the band (the rest is room for
    // tall and low-hanging letters).
    const w = Math.min(width, (chars * band) / 2 / STRETCH);
    return { text, y: i * (band + gap), w, band, stretch: band / 2 / (w / chars) };
  });
}
