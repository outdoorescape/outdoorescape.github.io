// The tangram silhouette as a phone card: the pieces with their digits and
// the outline with its marks, both the drawings from the printed page
// (data-fig="tg-legend" and "tg-shape"), then boxes for the code. The
// players fill the shape with real pieces (a set, or the cut-out sheet), or
// on the screen (play/TangramView.vue). See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { planTangram } from "./tangram.js";
import { tangramDefaults } from "./defaults.js";

export function tangramCard(settings, lang) {
  const s = { ...tangramDefaults(lang), ...settings };
  const plan = planTangram({ code: s.code, seed: Math.max(1, parseInt(s.seed, 10) || 1), paper: s.paper, unit: s.unit });
  if (plan.problems.some((p) => p.level === "error") || !plan.marks.length) return null;
  const code = lang === "en" || lang === "es" ? lang : "he";
  const T = (key, params) => tIn(code, key, params);
  return {
    d: code === "he" ? "rtl" : "ltr",
    b: [
      { h: String(s.title || "").trim() || T("tg.sheet.title") },
      { p: T("tg.sheet.rules") },
      { fig: "tg-legend" },
      { p: T("tg.sheet.code") },
      { fig: "tg-shape" },
      { fill: T("tg.sheet.fill"), f: [plan.marks.length], ltr: 1 },
    ],
  };
}
