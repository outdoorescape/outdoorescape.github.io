// The word search as a phone card: the letter grid, where a tap highlights a
// letter (to mark the words found), the instructions and the word list in
// alphabetical order, as on paper. The paper has no boxes for the message
// (its letters are read off the grid), so neither does the card; the message
// itself is only scattered in the grid, as on paper. See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { planWordSearch, WORDSEARCH_DEFAULTS } from "./wordsearch.js";

export function wordsearchCard(s, lang) {
  const def = WORDSEARCH_DEFAULTS[lang === "en" ? "en" : "he"];
  let words = s.words ?? def.words;
  // An older station with only its message: words in the message's language,
  // leaving out the message's own words (as the tool does).
  if (!s.words && s.message) {
    const inMessage = String(s.message).toLowerCase();
    words = WORDSEARCH_DEFAULTS[/[\u0590-\u05FF]/.test(s.message) ? "he" : "en"].words
      .split("\n")
      .filter((w) => !inMessage.includes(w.toLowerCase()))
      .join("\n");
  }
  const plan = planWordSearch({
    words: String(words),
    message: String(s.message ?? def.message),
    level: s.level || "medium",
    rows: parseInt(s.rows, 10) || 0,
    cols: parseInt(s.cols, 10) || 0,
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
  });
  if (plan.problems.some((p) => p.level === "error")) return null;
  const l = plan.rtl ? "he" : "en";
  const T = (key) => tIn(l, key);

  // The grid's rows are as printed, left to right, in either language.
  const blocks = [{ h: T("ws.sheet.title") }, { g: plan.grid, tap: "mark", ltr: 1 }];
  if (s.instructions ?? true) blocks.push({ p: T(plan.message ? "ws.sheet.howMessage" : "ws.sheet.how") });
  blocks.push({ l: [...plan.words].sort((a, b) => a.localeCompare(b, l)) });
  return { d: plan.rtl ? "rtl" : "ltr", b: blocks };
}
