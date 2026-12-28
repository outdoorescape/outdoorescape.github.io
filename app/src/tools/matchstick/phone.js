// Matchstick equations as a phone card: each wrong equation is the drawing
// from the printed page (data-fig="eq-N" on its MatchEquation), with what to
// do with a match; then boxes for the code. The fixes and the digits stay out
// of it. See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { planMatchsticks } from "./matchstick.js";

export function matchstickCard(s, lang) {
  const plan = planMatchsticks({
    code: s.code ?? "472",
    kind: s.kind || "move",
    ops: s.ops || "both",
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
  });
  if (plan.problems.some((p) => p.level === "error") || !plan.cards.length) return null;
  const code = lang === "en" || lang === "es" ? lang : "he";
  const T = (key, params) => tIn(code, key, params);

  const blocks = [{ h: String(s.title || "").trim() || T("mt.title") }, { p: T("mt.sheet.foot") }];
  plan.cards.forEach((c, i) => {
    const n = i + 1;
    if (i) blocks.push({ hr: 1 });
    blocks.push({ p: `${n}. ${T(`mt.sheet.${c.kind}`)}`, b: 1 }, { fig: `eq-${n}` });
  });
  blocks.push({ fill: T("mt.sheet.code"), f: [plan.cards.length], ltr: 1 });
  return { d: code === "he" ? "rtl" : "ltr", b: blocks };
}
