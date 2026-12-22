// The coordinate map as a phone card: the gridded map (picture and all)
// taken from the printed page, then the clue sheet's coordinates, a line of
// them for each word of the message with boxes to write its letters.
// The message stays out of it. See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { planMap } from "./map.js";

const DEFAULT_MESSAGE = { he: "חפשו ליד הבאר", en: "Look by the well" };
// Each coordinate kept left to right inside a Hebrew line (ג4, as on paper).
const iso = (s) => `\u2066${s}\u2069`;

export function mapCard(s, lang) {
  const message = String(s.message ?? DEFAULT_MESSAGE[lang === "en" ? "en" : "he"]);
  const rtlMsg = /[\u0590-\u05FF]/.test(message);
  const labels = (s.labels ?? "auto") === "auto" ? (rtlMsg ? "hebrew" : "latin") : s.labels;
  const plan = planMap({
    message,
    rows: s.rows ?? 8,
    cols: s.cols ?? 8,
    fill: s.fill ?? "full",
    reuse: !!s.reuse,
    labels,
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
  });
  if (plan.problems.some((p) => p.level === "error")) return null;
  const T = (key) => tIn(plan.rtl ? "he" : "en", key);
  const title = String(s.title ?? "").trim();

  return {
    d: plan.rtl ? "rtl" : "ltr",
    b: [
      ...(title ? [{ h: title }] : []),
      { fig: "map" },
      { h: T("map.sheet.cluesTitle") },
      { q: plan.clues.map((word, i) => ({ n: i + 1, x: word.map((l) => iso(l.coord)).join("  "), f: [word.length] })) },
    ],
  };
}
