// The crossword as a phone card: the grid with a box in every square and the
// clue numbers in their corners, the across and down clues, then the marked
// squares. The grid block can't shade a square, so each marked square is
// named by its word ("letter 2 of 5 across"), in the secret word's order,
// above the secret word's boxes. No answer or secret letter is in it.
// See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { CROSSWORD_DEFAULTS, parseEntries, planCrossword } from "./crossword.js";

export function crosswordCard(s, lang) {
  const def = CROSSWORD_DEFAULTS[lang] || CROSSWORD_DEFAULTS.he;
  const plan = planCrossword({
    entries: parseEntries(String(s.entries ?? def.entries)),
    secret: String(s.secret ?? def.secret),
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
    ui: lang,
  });
  if (plan.problems.some((p) => p.level === "error")) return null;
  const T = (key, params) => tIn(plan.lang, key, params);
  const counts = s.letterCounts ?? true;

  // Rows in reading order (the paper mirrors a Hebrew grid, as the card does).
  const numbers = new Map(plan.words.map((w) => [`${w.r},${w.c}`, w.number]));
  // A marked square is shaded, with its place in the secret word in the other corner.
  const marked = new Map(plan.marks.map((m) => [`${m.r},${m.c}`, m.index]));
  const g = plan.grid.map((row, r) =>
    row.map((ch, c) => {
      if (!ch) return null;
      const k = marked.get(`${r},${c}`);
      return `?${numbers.get(`${r},${c}`) ?? ""}${k ? `*${k}` : ""}`;
    }),
  );

  const sorted = (dir) => plan.words.filter((w) => w.dir === dir).sort((a, b) => a.number - b.number);
  const clues = (dir) => ({
    q: sorted(dir).map((w) => ({ n: w.number, x: `${w.clue}${counts ? ` (${w.length})` : ""}` })),
  });

  const blocks = [{ h: String(s.title || "").trim() || T("cw.sheet.title") }, { g }];
  for (const dir of ["across", "down"]) {
    if (!sorted(dir).length) continue;
    blocks.push({ h: T(`cw.sheet.${dir}`) }, clues(dir));
  }

  if (plan.marks.length) {
    blocks.push({ p: T("cw.phone.marks") });
    if (s.secretBoxes ?? true) blocks.push({ fill: T("cw.sheet.secret"), f: [plan.secret.length] });
  }
  return { d: plan.rtl ? "rtl" : "ltr", b: blocks };
}
