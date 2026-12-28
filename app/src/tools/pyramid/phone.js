// The number pyramid as a phone card: the instruction, then the pyramid with
// the top brick first, each row centred over the one below, the printed
// bricks given and a box to type a number in for every other one. As on
// paper the top brick is the code, so there are no other code boxes.
// See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { planPyramid } from "./pyramid.js";

export function pyramidCard(s, lang) {
  const l = ["en", "es"].includes(lang) ? lang : "he";
  const T = (key, params) => tIn(l, key, params);
  const plan = planPyramid({
    code: s.code ?? "352",
    rows: s.rows ?? 5,
    level: s.level || "medium",
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
  });
  if (plan.problems.some((p) => p.level === "error")) return null;
  const given = new Set(plan.given);
  // plan.rows[0] is the base; the card goes from the top down, left to right as printed.
  const g = plan.rows
    .map((row, r) => row.map((v, i) => (given.has(`${r},${i}`) ? String(v) : r === plan.n - 1 ? "?*" : "?")))
    .reverse();
  return {
    d: l === "he" ? "rtl" : "ltr",
    b: [
      { h: String(s.title || "").trim() || T("py.sheet.title") },
      { p: String(s.instructions || "").trim() || T("py.sheet.how") },
      { g, center: 1, num: 1, ltr: 1 },
    ],
  };
}
