// Coloured cards on a black-and-white printer: each colour prints as a grey of
// its own lightness. This finds the card colours that would fade on paper,
// and keeps the on-screen grey preview switch.
import { ref, watchEffect } from "vue";

/** "rgb(12, 34, 56)" or "color(srgb 0.1 0.2 0.3)" → [r, g, b] in 0–255, or null. */
export function parseColour(text) {
  const s = String(text || "").trim();
  let m = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  if (m) return [+m[1], +m[2], +m[3]];
  m = s.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/i);
  if (m) return [+m[1] * 255, +m[2] * 255, +m[3] * 255];
  return null;
}

/** The relative luminance (0 black – 1 white): the grey a printer gives it. */
export function luminance([r, g, b]) {
  const lin = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** How far apart two colours are in lightness (1 the same, 21 black on white). */
export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const WHITE = [255, 255, 255];

/**
 * What would fade in grey: colours = { accent, muted, pill, boardLight,
 * boardDark } as [r, g, b]. Returns the names of the problems.
 */
export function bwProblems(colours) {
  const out = [];
  const { accent, muted, pill, boardLight, boardDark } = colours;
  // Headings, lines and the cut line in the accent, on white paper.
  if (accent && contrast(accent, WHITE) < 3) out.push("accent");
  // Small grey text.
  if (muted && contrast(muted, WHITE) < 3) out.push("muted");
  // White words on the place pill.
  if (pill && contrast(pill, WHITE) < 3) out.push("pill");
  // A chess board whose squares turn the same grey.
  if (boardLight && boardDark && contrast(boardLight, boardDark) < 1.35) out.push("board");
  return out;
}

/**
 * The card colours as the browser works them out, read from a coloured card
 * on the page (null when there isn't one on screen).
 */
export function readCardColours(doc = document) {
  const sheet = doc.querySelector(".sheet.desert");
  if (!sheet) return null;
  const probe = doc.createElement("span");
  probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none";
  sheet.append(probe);
  const read = (name) => {
    probe.style.color = `var(${name})`;
    return parseColour(getComputedStyle(probe).color);
  };
  try {
    return {
      accent: read("--card-accent"),
      muted: read("--card-muted"),
      pill: read("--card-pill"),
      boardLight: read("--card-board-light"),
      boardDark: read("--card-board-dark"),
    };
  } finally {
    probe.remove();
  }
}

// The on-screen preview in grey, as a black-and-white printer would print.
export const bwPreview = ref(false);
watchEffect(() => {
  if (typeof document !== "undefined") document.documentElement.classList.toggle("bw-preview", bwPreview.value);
});
