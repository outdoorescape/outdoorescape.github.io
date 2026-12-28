// The book cipher as a phone card: the clue sheet, a row of boxes for each
// word of the message under its clues. Counted by paragraph, the text comes
// first, paragraph by paragraph. Counted by line, it comes page by page, each
// line numbered, its lines broken as on the printed page (layout.js, with the
// printed font's widths: in the studio's browser, when the game is made);
// without the font to measure with there is no card, and the phone shows the
// printed pages. With a real book, the players use the book itself: the card
// is only the clues.
// See play/PhoneCard.vue for the blocks.
import "./messages.js";
import { sheetLang, tIn } from "../../i18n.js";
import { bookPages, letters, planBookCipher, tokenize } from "./book.js";
import { bookDefaults, SAMPLES } from "./defaults.js";
import { canvasMeasure, fontReady, printedLayout } from "./layout.js";

/** measure: the printed font's widths (layout.js canvasMeasure); for tests. */
export function bookCard(s, lang, { measure } = {}) {
  const l0 = SAMPLES[lang] ? lang : "he";
  const isBook = s.source === "book";
  const refBy = isBook ? "line" : s.refBy || "line";
  const unit = s.unit || "words";
  const text = s.text ?? SAMPLES[l0].text;
  const message = s.message ?? SAMPLES[l0].message;
  const entries = (s.bookEntries || []).filter((e) => String(e.text || "").trim());
  const paragraphs = tokenize(text);
  if (isBook ? !entries.length : !paragraphs.length) return null;
  // Counted by paragraph, the lines don't matter: one line a paragraph will do.
  let pages;
  if (isBook) pages = bookPages(entries);
  else if (refBy === "paragraph") pages = [paragraphs.map((words, p) => ({ paragraph: p + 1, first: true, words: words.map((w) => ({ ...w, inLine: w.n })) }))];
  else {
    const m = measure || (fontReady() && canvasMeasure());
    if (!m) return null;
    pages = printedLayout(paragraphs, { ...bookDefaults(l0), ...s, refBy }, m);
  }
  const plan = planBookCipher({
    pages,
    message,
    unit,
    refBy,
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
    pageNumbers: isBook ? entries.map((e, i) => parseInt(e.number, 10) || i + 1) : null,
  });
  if (plan.problems.some((p) => p.level === "error")) return null;

  const shown = isBook ? entries.map((e) => e.text).join(" ") : text;
  const rtl = /[\u0590-\u05FF]/.test(shown);
  // The sheet speaks the text's language (Hebrew, Spanish or English).
  const sl = rtl ? "he" : sheetLang(shown, lang === "es" ? "es" : "en") === "es" ? "es" : "en";
  const T = (key, params) => tIn(sl, key, params);
  const name = String(s.bookTitle || "").trim();
  const blocks = [];
  if (!isBook) {
    if (name) blocks.push({ h: name });
    if (refBy === "paragraph") {
      // Each paragraph with its number, as in the margin on paper.
      blocks.push({ q: paragraphs.map((words, p) => ({ n: p + 1, x: words.map((w) => w.text).join(" ") })) });
    } else {
      // Each page with its number, and every line numbered (on paper only
      // some are, in the margin).
      pages.forEach((page, pg) => {
        if (!plan.onePage) blocks.push({ h: T("book.sheet.page", { n: pg + 1 }) });
        blocks.push({ q: page.map((line, i) => ({ n: i + 1, x: line.words.map((w) => w.text).join(" ") })) });
      });
    }
    blocks.push({ hr: 1 });
  }
  blocks.push({ h: T("book.sheet.cluesTitle") });
  if (isBook && name) blocks.push({ p: T("book.sheet.fromBook", { name }) });
  const parts = refBy === "paragraph" ? ["paragraph", "word"] : plan.onePage ? ["line", "word"] : ["page", "line", "word"];
  if (unit === "letters") parts.push("letter");
  blocks.push({ p: parts.map((k) => T("book.sheet.part." + k)).join(" – ") });
  // A word of the message: its clues, then a box for each letter (a whole
  // word's boxes count its letters, where paper has a line to write on).
  const lines = s.writeLines !== false;
  blocks.push({
    q: plan.clues.map((word, i) => {
      const count = unit === "words" ? letters(word[0]?.target || "").length : word.length;
      return { n: i + 1, x: word.map((c) => c.ref.join("-")).join("   "), ...(lines && count ? { f: [count] } : {}) };
    }),
  });
  return { d: rtl ? "rtl" : "ltr", b: blocks };
}
