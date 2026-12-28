// What's missing? as a phone card: the two pictures one above the other,
// each taken from the printed page ("pic-1", "pic-2"), then what to look
// for. The answer is a place to go, so there are no boxes, and it stays out
// of the card. See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { planPictureDiff } from "./picturediff.js";

export function pictureDiffCard(s, lang) {
  const plan = planPictureDiff({
    answer: s.answer ?? "bed",
    where: s.where ?? "home",
    level: s.level ?? "easy",
    mode: s.mode ?? "missing",
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
  });
  if (plan.problems.some((p) => p.level === "error")) return null;
  const l = ["en", "es"].includes(lang) ? lang : "he";
  const he = l === "he";
  const T = (key) => tIn(l, key);
  return {
    d: he ? "rtl" : "ltr",
    b: [
      { h: String(s.title || "").trim() || T(`pd.sheet.title.${plan.mode}`) },
      { fig: "pic-1" },
      { fig: "pic-2" },
      { p: `👀 ❓ 🏃 ${T(`pd.sheet.ask.${plan.mode}`)}`, b: 1 },
    ],
  };
}
