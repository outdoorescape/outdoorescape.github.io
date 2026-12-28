// Guidebook questions: players answer questions from a real book, leaflet or
// sign (a park's guide, a museum map). Either the first letters of the
// answers spell a word, which unlocks one last question whose answer is the
// code; or the answers themselves, in order, make the code. The studio can't
// read the book, so it checks what it can: that the organiser's answers do
// spell the word and make the code.

import { foldAccents } from "../../alphabets.js";

const LETTER = /[\p{L}\p{N}]/u;

/** "page | question | answer" lines; the page may be left out. */
export function readQuestions(text) {
  return String(text || "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split("|").map((p) => p.trim());
      if (parts.length >= 3) return { page: parts[0], question: parts[1], answer: parts.slice(2).join(" ") };
      if (parts.length === 2) return { page: "", question: parts[0], answer: parts[1] };
      return { page: "", question: parts[0], answer: "" };
    });
}

// Hebrew final letters count as their ordinary forms (a word's first letter is never final).
const FINALS = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };
const TO_FINAL = Object.fromEntries(Object.entries(FINALS).map(([f, o]) => [o, f]));
// Spanish accents don't matter (Ñ stays a letter of its own).
const norm = (s) =>
  foldAccents(s)
    .toLocaleUpperCase()
    .replace(/[^\p{L}\p{N}]/gu, "")
    .replace(/[ךםןףץ]/g, (c) => FINALS[c]);
/** The word as it is written: a Hebrew word ends in its final letter. */
const written = (w) => w.replace(/[כמנפצ]$/, (c) => TO_FINAL[c]);
const firstOf = (answer) => [...foldAccents(answer)].find((c) => LETTER.test(c))?.toLocaleUpperCase() || "";

/** Blanks for an answer: one per letter or digit, words kept apart. */
export const blanks = (answer) =>
  String(answer || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => [...w].filter((c) => LETTER.test(c)).length);

/**
 * Checks the questions against the mode and the code. Returns
 * { questions, word, ok, problems }, where word is what the first letters
 * spell (mode "first") or what the answers make (mode "answers").
 */
export function checkGuide({ questions: text, mode = "first", word: wanted = "", final = "", message = "" }) {
  const questions = readQuestions(text);
  const problems = [];
  if (!questions.length) problems.push({ code: "gb-no-questions", level: "error" });
  questions.forEach((q, i) => {
    if (!q.answer) problems.push({ code: "gb-no-answer", level: "error", n: i + 1 });
  });
  const code = norm(message);
  if (!code) problems.push({ code: "gb-no-code", level: "error" });
  let word = "";
  if (mode === "answers") {
    word = questions.map((q) => norm(q.answer)).join("");
    if (code && word && word !== code) problems.push({ code: "gb-answers-differ", level: "error", word });
  } else {
    const letters = questions.map((q) => firstOf(q.answer)).join("");
    word = written(letters);
    const want = norm(wanted);
    if (want && letters !== want) problems.push({ code: "gb-word-differs", level: "error", word, want: wanted.trim() });
    // Without a last question the word itself is the code.
    if (!String(final).trim() && code && letters !== code) problems.push({ code: "gb-word-not-code", level: "error", word });
  }
  return { questions, word, ok: !problems.some((p) => p.level === "error"), problems };
}
