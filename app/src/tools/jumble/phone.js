// The word jumble as a phone card: each word's mixed letters with boxes to
// put it back together (a line of _ and ◯ shows which square is circled,
// with its number when the words are in another order), then the answer's
// boxes. The words and the answer stay out of it. See play/PhoneCard.vue.
import "./messages.js";
import { sheetLang, tIn } from "../../i18n.js";
import { planJumble } from "./jumble.js";

export function jumbleCard(s, lang) {
  const answer = String(s.answer ?? "");
  const words = String(s.words ?? "");
  const seed = Math.max(1, parseInt(s.seed, 10) || 1);
  const plan = planJumble({ answer, words, seed });
  if (plan.problems.some((p) => p.level === "error")) return null;
  // In the words' own language, as on the paper.
  const code = sheetLang(answer + words, lang);
  const rtl = code === "he";
  const T = (key, params) => tIn(code, key, params);
  const mix = !!s.mixOrder;

  // Mixed order: the same shuffle as the printed page, so the numbers match.
  let items = plan.items.map((it) => ({ ...it, n: it.letter + 1 }));
  if (mix) {
    const k = (parseInt(s.seed, 10) || 1) * 31;
    items = items
      .map((it, i) => ({ it, k: Math.sin(k + i * 12.9898) * 43758.5453 % 1 }))
      .sort((a, b) => a.k - b.k)
      .map((x) => x.it);
  }
  const arrow = rtl ? "←" : "→";
  const squares = (it) => it.word.map((_, j) => (j === it.circle ? (mix ? `◯${it.n}` : "◯") : "_")).join(" ");

  const blocks = [
    { h: String(s.title || "").trim() || T("jb.sheet.title") },
    { p: String(s.instructions || "").trim() || T(mix ? "jb.sheet.howMixed" : "jb.sheet.how") },
    {
      q: items.map((it, i) => ({
        n: i + 1,
        x: `${it.clue ? `${it.clue}: ` : ""}${it.mixed.join(" ")} ${arrow} ${squares(it)}`,
        f: [it.word.length],
      })),
    },
    { fill: T("jb.sheet.answer"), f: [plan.answer.length] },
  ];
  return { d: rtl ? "rtl" : "ltr", b: blocks };
}
