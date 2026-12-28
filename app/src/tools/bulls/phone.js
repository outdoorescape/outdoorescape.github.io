// Bulls and cows as a phone card: the earlier tries, each with what it got
// right (in words or as ● ○), then boxes for the code. Cards printed apart
// follow one another, divided by a line. The code stays out of it.
// See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { planBulls, splitClues } from "./bulls.js";

export function bullsCard(s, lang) {
  const plan = planBulls({
    code: s.message ?? "",
    own: s.own ?? "",
    useOwn: s.source === "own",
    level: s.level || "medium",
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
  });
  if (plan.problems.some((p) => p.level === "error")) return null;
  const l = lang === "en" || lang === "es" ? lang : "he";
  const T = (key, params) => tIn(l, key, params);
  const len = plan.code.length;
  const pegs = s.style === "pegs";
  const mark = (c) => "●".repeat(c.bulls) + "○".repeat(c.cows) || "–";

  const groups = splitClues(plan.clues, Math.max(1, parseInt(s.cards, 10) || 1));
  const blocks = [{ h: String(s.heading || "").trim() || T("bc.sheet.title") }];
  let n = 0;
  groups.forEach((g, k) => {
    if (k) blocks.push({ hr: 1 });
    blocks.push({ p: T(k === 0 ? "bc.sheet.rules" : "bc.sheet.more", { len }) });
    if (pegs) blocks.push({ p: T("bc.sheet.pegs") });
    blocks.push({ q: g.map((c) => ({ n: ++n, x: `${c.guess}   ${pegs ? mark(c) : T("bc.sheet.feedback", c)}` })) });
    // "Keep this card" is left out: on the phone, every card is here.
    if (groups.length > 1) blocks.push({ p: T("bc.sheet.cardKofN", { k: k + 1, n: groups.length }) });
  });
  if (groups.length > 1) blocks.push({ p: T("bc.sheet.collect"), b: 1 });
  blocks.push({ fill: T("bc.sheet.keyCode"), f: [len], ltr: 1 });
  return { d: l === "he" ? "rtl" : "ltr", b: blocks };
}
