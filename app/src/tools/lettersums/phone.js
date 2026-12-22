// Letter sums as a phone card: the sum in letters, right-aligned in columns
// as on paper, the letters given, then boxes for the code with its letters
// under them. No digit of the code or of the sum's numbers is in it.
// See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { planLetterSums } from "./lettersums.js";

const ALPHABET = { he: "אבגדהוזחטיכלמנסעפצקרשת", en: "ABCDEFGHIJKLMNOPQRSTUVWXYZ" };
// Keeps each Hebrew letter in its own column in a left-to-right line (the
// letters of a sum are digits, read left to right).
const LRM = "\u200e";

export function letterSumsCard(s, lang) {
  const l = lang === "en" ? "en" : "he";
  const T = (key, params) => tIn(l, key, params);
  const plan = planLetterSums({
    code: s.code ?? "",
    level: s.level || "easy",
    alphabet: ALPHABET[l],
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
  });
  if (plan.problems.some((p) => p.level === "error")) return null;

  // Each letter in a column two wide; + before the second row; a line above the total.
  const spaced = (letters) => letters.map((c) => c + LRM).join(" ");
  const width = [...plan.rows[2]].length;
  const row = (word, sign = " ") => `${sign} ${"  ".repeat(width - [...word].length)}${spaced([...word])}`;
  const sum = [row(plan.rows[0]), row(plan.rows[1], "+"), "─".repeat(2 * width + 1), row(plan.rows[2])].join("\n");

  const blocks = [];
  if (String(s.title || "").trim()) blocks.push({ h: s.title.trim() });
  blocks.push({ p: T("ls.sheet.ask") }, { c: sum, ltr: 1 });
  if (plan.given.length) {
    blocks.push({ p: T("ls.sheet.given"), b: 1 });
    blocks.push({ p: plan.given.map((g) => `${g.letter} = ${g.digit}`).join("   ") });
  }
  blocks.push({ fill: T("ls.sheet.code"), f: [plan.codeWord.length], ltr: 1 });
  blocks.push({ c: spaced(plan.codeWord), ltr: 1 });
  return { d: l === "he" ? "rtl" : "ltr", b: blocks };
}
