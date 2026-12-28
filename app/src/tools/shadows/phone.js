// Whose shadow? as a phone card: the shadow and the pictures to choose from,
// both taken from the printed page ("shadow", "choices"), with what to do
// between them. The answer is a place to go, so there are no boxes, and it
// stays out of the card. See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { planShadows } from "./shadows.js";

export function shadowsCard(s, lang) {
  const plan = planShadows({
    answer: s.answer ?? "shoe",
    where: s.where ?? "home",
    level: s.level ?? "easy",
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
  });
  if (plan.problems.some((p) => p.level === "error")) return null;
  const l = ["en", "es"].includes(lang) ? lang : "he";
  const he = l === "he";
  const T = (key) => tIn(l, key);
  return {
    d: he ? "rtl" : "ltr",
    b: [
      { h: String(s.title || "").trim() || T("sh.sheet.title") },
      { fig: "shadow" },
      { p: `👆 ❓ 👇 ⭕ ${T("sh.sheet.ask")}`, b: 1 },
      { fig: "choices" },
    ],
  };
}
