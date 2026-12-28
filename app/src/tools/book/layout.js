// How the printed text breaks into lines and pages: the paper, the font size
// and the printed font's widths. The tool prints with it and the phone card
// shows the same lines, so that a clue's page–line–word means the same word
// on paper and on the screen.
import { PT_TO_MM, sheetGeometry } from "../../print/paper.js";
import { layoutText } from "./book.js";

export const FONT = '"Heebo"';
export const DEFAULT_PT = { A4: 12, A5: 10.5, A6: 9 };
export const LINE_H = 1.6; // in font sizes
export const GUTTER = 8; // mm, for line or paragraph numbers

/** The page's frame, the font size (mm), and the box the text fills. */
export function textGeometry(s) {
  const frame = sheetGeometry(s.paper);
  const fontMm = (parseFloat(s.fontPt) || DEFAULT_PT[s.paper] || 11) * PT_TO_MM;
  const numbered = s.refBy === "paragraph" || s.lineNumbers !== "none";
  const head = String(s.bookTitle || "").trim() ? fontMm * 2.6 : 0;
  const top = frame.mark + 2 + head;
  const bottom = frame.mark + fontMm * 2.4; // room for the page number
  const width = frame.frameW - 2 * frame.mark - (numbered ? GUTTER : 0);
  const lines = Math.max(3, Math.floor((frame.frameH - top - bottom) / (fontMm * LINE_H)));
  return { frame, fontMm, numbered, textBox: { top, width, lines } };
}

/**
 * The printed pages of the text (layoutText's), for these settings.
 * measureAt100(text): the text's width in font sizes (canvasMeasure).
 */
export function printedLayout(paragraphs, s, measureAt100) {
  const { fontMm, textBox } = textGeometry(s);
  return layoutText(paragraphs, {
    measure: (w) => measureAt100(w) * fontMm,
    space: measureAt100(" ") * fontMm,
    lineWidth: textBox.width * 0.98,
    linesPerPage: textBox.lines,
  });
}

let ctx = null;
/** The printed font's widths, measured on a canvas; null without a browser. */
export function canvasMeasure() {
  if (typeof document === "undefined") return null;
  ctx ||= document.createElement("canvas").getContext("2d");
  if (!ctx) return null;
  return (text) => {
    ctx.font = `400 100px ${FONT}, Arial, sans-serif`;
    return ctx.measureText(text).width / 100;
  };
}

/** Whether the printed font is ready to measure with (else its widths are a stand-in's). */
export function fontReady() {
  try {
    return typeof document !== "undefined" && !!document.fonts?.check(`400 20px ${FONT}`, "אבג abc 123");
  } catch {
    return false;
  }
}
