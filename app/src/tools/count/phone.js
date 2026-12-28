// Count and open as a phone card: what to do, the picture (the boxes or the
// mixed scene, taken from the printed page as "pic"), then the strip: each
// thing over a box for its number, in the lock's order (left to right).
// The counts stay out of it. See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { planCount } from "./count.js";

export function countCard(s, lang) {
  const plan = planCount({
    code: String(s.code ?? "352"),
    level: s.level ?? "easy",
    set: s.set ?? "fruit",
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
  });
  if (plan.problems.some((p) => p.level === "error")) return null;
  const l = ["en", "es"].includes(lang) ? lang : "he";
  const he = l === "he";
  const T = (key) => tIn(l, key);
  return {
    d: he ? "rtl" : "ltr",
    b: [
      { h: String(s.title || "").trim() || T("cn.sheet.title") },
      { p: T(`cn.sheet.ask.${plan.level}`) },
      { fig: "pic" },
      { g: [plan.items.map(() => "?")], top: plan.items.map((it) => it.emoji), num: 1, ltr: 1 },
    ],
  };
}
