// Trick text: a message printed so it can't be read the usual way.
// mirror: left and right swapped; read it in a mirror (a phone's selfie camera
//   works too) or from the back of the page held up to a window.
// flip: upside down and mirrored; a mirror held along the top edge reads it.
// tilt: squeezed and stretched along the page, so it looks like stripes; lift
//   the page to eye level and look along it from the bottom edge.
// Each gets harder:
// tilt   easy: letters 10× taller than wide, read from the bottom edge.
//        medium: 18×, thin stripes face on.
//        hard: 24×, and every other line is upside down, read from the top
//        edge, so the page has to be turned round for it.
// (Stretching runs along the page's length: across it the letters would be
// too small to read once seen at such a low angle.)
// mirror/flip  easy: as written.
//        medium: no spaces between the words.
//        hard: no spaces, and the lines take turns: one mirrored, the next
//        upside down, so the mirror moves between the side and the top.
export const MODES = ["mirror", "flip", "tilt"];
export const LEVELS = ["easy", "medium", "hard"];
export const TILT = { easy: { stretch: 10 }, medium: { stretch: 18 }, hard: { stretch: 24, turn: true } };
export const MAX_LINES = 6;
export const MAX_CHARS = 40;

/** The studio's sample message, in each language (short lines, so they stretch well). */
export const TRICKTEXT_DEFAULTS = {
  he: { message: "מתחת\nלספסל" },
  en: { message: "UNDER\nTHE BENCH" },
  es: { message: "DEBAJO\nDEL BANCO" },
};

/** The message's lines, and what's wrong with it. */
export function planTrickText({ message = "", mode = "mirror", level = "easy" }) {
  const problems = [];
  const lines = String(message)
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (mode !== "tilt" && level !== "easy") lines.forEach((l, i) => (lines[i] = l.replace(/\s+/g, "")));
  if (!lines.length) problems.push({ level: "error", code: "tt-no-message" });
  if (lines.length > MAX_LINES) problems.push({ level: "error", code: "tt-too-many-lines", max: MAX_LINES });
  const longest = Math.max(0, ...lines.map((l) => [...l].length));
  if (longest > MAX_CHARS) problems.push({ level: "error", code: "tt-too-long", max: MAX_CHARS });
  // Stretched letters need room: long lines get too thin to read.
  if (mode === "tilt" && longest > 14) problems.push({ level: "warning", code: "tt-tilt-long" });
  if (mode === "tilt" && lines.length > 3) problems.push({ level: "warning", code: "tt-tilt-lines" });
  // How each line is turned: mirror (left–right) or flip (upside down).
  const looks = lines.map((_, i) => (mode === "tilt" ? "tilt" : level === "hard" && i % 2 ? (mode === "mirror" ? "flip" : "mirror") : mode));
  return { lines, longest, looks, problems };
}

/**
 * The size of each line when tilted: lines share the page's height, and each
 * letter is about `stretch` times taller than wide, so face on the page shows
 * thin stripes. Looking along the page at a low angle squeezes them back.
 */
export const STRETCH = 10;
export function tiltBands({ lines, width, height, gap = 8, stretch = STRETCH }) {
  const n = Math.max(1, lines.length);
  const band = (height - gap * (n - 1)) / n;
  return lines.map((text, i) => {
    const chars = Math.max(1, [...text].length);
    // The letters' own height is about half the band (the rest is room for
    // tall and low-hanging letters).
    const w = Math.min(width, (chars * band) / 2 / stretch);
    return { text, y: i * (band + gap), w, band, stretch: band / 2 / (w / chars) };
  });
}
