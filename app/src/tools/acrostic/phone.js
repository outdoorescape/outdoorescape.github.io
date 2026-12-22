// The acrostic letter as a phone card: the heading, the text line by line
// (in "lines" mode the lines are the puzzle) and the hint. The message and
// the marked letters (the answer key) stay out. See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { checkAcrostic } from "./acrostic.js";

export function acrosticCard(s, lang) {
  const mode = s.mode || "lines";
  const n = s.n ?? 3;
  const check = checkAcrostic({ message: s.message, text: s.text, mode, n });
  if (!check.ok) return null;
  const rtl = /[\u0590-\u05FF]/.test(s.text || s.message || "") || (!s.text && lang !== "en");
  const T = (key, params) => tIn(rtl ? "he" : "en", key, params);
  const blocks = [{ h: String(s.heading || "").trim() || T("ac.sheet.title") }];
  for (const line of String(s.text).split("\n")) if (line.trim()) blocks.push({ p: line.trim() });
  const hint = s.hint || "gentle";
  if (hint !== "none") blocks.push({ p: T(`ac.sheet.hint.${hint}.${mode}`, { n }) });
  return { d: rtl ? "rtl" : "ltr", b: blocks };
}
