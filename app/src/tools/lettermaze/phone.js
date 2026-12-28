// The letter maze as a phone card: a square for each cell, with its letter,
// and the maze's walls drawn on the squares' sides (the grid's w). ↓ over the
// start and under the finish. Tapping a square marks it, to trace the way.
// Then boxes for the message. Left to right, as on the paper. The route stays
// out of it. Too wide for a phone (more than 16 columns): null, the paper.
// See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { PT_TO_MM, sheetGeometry } from "../../print/paper.js";
import { E, N, S, W, planLetterMaze } from "./maze.js";

const DEFAULTS = { he: { message: "חפשו מתחת לשיטה" }, en: { message: "Look under the acacia" }, es: { message: "Buscad bajo la acacia" } };
export const MAX_COLS = 16; // squares across that still fit a phone

// The page's shape, which the automatic size follows (as LetterMazeTool.vue does).
function aspectOf(paper, instructions) {
  const f = sheetGeometry(paper);
  const lineMm = f.maxPt * PT_TO_MM * 1.5;
  const top = f.titlePt * PT_TO_MM * 1.9 + f.mark + 4;
  const notes = instructions ? 2 * lineMm + 3 : 0;
  const w = f.frameW - 2 * f.mark;
  const h = f.frameH - top - f.mark - notes - 4;
  return Math.max(0.6, Math.min(2, (h - 16) / w));
}

export function letterMazeCard(settings, lang) {
  const s = { ...(DEFAULTS[lang] || DEFAULTS.en), level: "medium", rows: "", cols: "", decoys: "everywhere", paper: "A4", instructions: true, seed: 1, ...settings };
  const plan = planLetterMaze({
    message: s.message,
    rows: parseInt(s.rows, 10) || 0,
    cols: parseInt(s.cols, 10) || 0,
    aspect: aspectOf(s.paper, s.instructions),
    level: s.level,
    decoys: s.decoys,
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
    ui: lang,
  });
  if (plan.problems.some((p) => p.level === "error") || plan.cols > MAX_COLS) return null;
  const T = (key, params) => tIn(plan.lang, key, params);

  const { rows, cols, open, letters, start, finish } = plan;
  const g = [];
  const w = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    let walls = "";
    for (let k = 0; k < cols; k++) {
      const i = r * cols + k;
      row.push(letters[i] || "");
      // A wall wherever the cell isn't open, each one drawn once: on its
      // right and bottom sides, and the top and left only along the edge.
      // The start and finish open out.
      let bits = (open[i] & E ? 0 : 2) | (open[i] & S ? 0 : 4);
      if (r === 0 && !(open[i] & N)) bits |= 1;
      if (k === 0 && !(open[i] & W)) bits |= 8;
      if (i === start) bits &= ~1;
      if (i === finish) bits &= ~4;
      walls += bits.toString(16);
    }
    g.push(row);
    w.push(walls);
  }
  const arrows = (at) => Array.from({ length: cols }, (_, k) => (k === at % cols ? "↓" : null));
  g.unshift(arrows(start));
  g.push(arrows(finish));
  w.unshift("");
  w.push("");

  return {
    d: plan.rtl ? "rtl" : "ltr",
    b: [
      { h: T("lm.sheet.title") },
      { p: T("lm.sheet.how") },
      { g, w, tap: "mark", ltr: 1 },
      // One box a letter: the paper doesn't show where the words break.
      { fill: T("lm.sheet.message"), f: Array(plan.message.length).fill(1) },
    ],
  };
}
