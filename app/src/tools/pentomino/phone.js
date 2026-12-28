// The pentomino silhouette as a phone card: the pieces with their digits and
// the outline with its marks, both the drawings from the printed page
// (data-fig="pt-legend" and "pt-shape"), then boxes for the code. The
// players still fill the shape with real pieces (a set, or the cut-out
// sheet); the filling and the code stay out of it. See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { planPentomino } from "./pentomino.js";
import { pentominoDefaults } from "./defaults.js";

export function pentominoCard(settings, lang) {
  const s = { ...pentominoDefaults(lang), ...settings };
  const plan = planPentomino({ code: s.code, pieces: s.pieces, seed: Math.max(1, parseInt(s.seed, 10) || 1), paper: s.paper, cell: s.cell });
  if (plan.problems.some((p) => p.level === "error") || !plan.marks.length) return null;
  const code = lang === "en" || lang === "es" ? lang : "he";
  const T = (key, params) => tIn(code, key, params);
  return {
    d: code === "he" ? "rtl" : "ltr",
    b: [
      { h: String(s.title || "").trim() || T("pt.sheet.title") },
      { p: T("pt.sheet.rules") },
      { fig: "pt-legend" },
      { p: T("pt.sheet.code") },
      { fig: "pt-shape" },
      { fill: T("pt.sheet.fill"), f: [plan.marks.length], ltr: 1 },
    ],
  };
}
