// Guidebook questions as a phone card: each question with boxes for its
// answer's letters (the first one marked when the first letters spell a
// word), then the word, the last question and the code. See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { blanks, checkGuide } from "./guidebook.js";

export function guidebookCard(s, lang) {
  const check = checkGuide({ questions: s.questions, mode: s.mode || "first", word: s.word, final: s.final, message: s.message });
  if (!check.ok) return null;
  const rtl = /[\u0590-\u05FF]/.test(s.questions || "") || (!s.questions && lang !== "en");
  const T = (key, params) => tIn(rtl ? "he" : "en", key, params);
  const first = (s.mode || "first") === "first";
  const book = String(s.book || "").trim();
  const showBlanks = s.showBlanks !== false;
  const codeLen = [...String(s.message || "").replace(/[^\p{L}\p{N}]/gu, "")].length;
  const blocks = [
    { h: String(s.heading || "").trim() || T("gb.sheet.title") },
    { p: T(first ? "gb.sheet.leadFirst" : "gb.sheet.leadAnswers", { book }) },
    {
      q: check.questions.map((q, i) => ({
        n: i + 1,
        pg: q.page ? T("gb.sheet.page", { page: q.page }) : "",
        x: q.question,
        ...(showBlanks ? { f: blanks(q.answer) } : {}),
      })),
      ...(first ? { first: 1 } : {}),
    },
  ];
  const final = first && String(s.final || "").trim();
  if (first) {
    blocks.push({ fill: T("gb.sheet.word"), f: [check.questions.length] });
    if (final) {
      blocks.push({ p: final });
      blocks.push({ fill: T("gb.sheet.code"), f: [codeLen], ltr: 1 });
    }
  } else blocks.push({ fill: T(check.questions.length === 1 ? "gb.sheet.answerOne" : "gb.sheet.codeAnswers"), f: [codeLen], ltr: 1 });
  if (String(s.outro || "").trim()) blocks.push({ p: s.outro.trim() });
  return { d: rtl ? "rtl" : "ltr", b: blocks };
}
