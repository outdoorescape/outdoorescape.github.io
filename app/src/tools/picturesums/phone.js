// Picture equations as a phone card: what a picture is, the sums (drawn on
// the printed page, marked data-fig="sums"), then the code's row of
// pictures with a box under each, as on paper. No picture's value is in it.
// See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { planPictureSums } from "./picturesums.js";

export function pictureSumsCard(s, lang) {
  const l = ["en", "es"].includes(lang) ? lang : "he";
  const T = (key, params) => tIn(l, key, params);
  // Defaults as PictureSumsTool.vue's.
  const plan = planPictureSums({
    code: s.code ?? "472",
    level: s.level || "easy",
    set: s.set || "fruit",
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
  });
  if (plan.problems.some((p) => p.level === "error")) return null;

  const blocks = [];
  if (String(s.title || "").trim()) blocks.push({ h: s.title.trim() });
  blocks.push(
    { p: T("ps.sheet.ask") },
    { fig: "sums" },
    { p: T("ps.sheet.code"), b: 1 },
    { g: [plan.codeRow.map((i) => plan.pictures[i]), plan.codeRow.map(() => "?")], ltr: 1 },
  );
  return { d: l === "he" ? "rtl" : "ltr", b: blocks };
}
