// The sudoku as a phone card: the instructions, the grid with its givens,
// thick lines around the boxes and a box to type a digit in every empty
// square (the lettered ones with their letter in the corner, as on paper),
// then boxes for the code with the letters under them. No digit of the
// solution is in it. See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { planNumberPuzzle } from "./sudoku.js";

export function numberPuzzleCard(s, lang) {
  const l = lang === "en" || lang === "es" ? lang : "he";
  const T = (key, params) => tIn(l, key, params);
  const plan = planNumberPuzzle({
    size: +(s.size ?? 6),
    level: s.level || "medium",
    codeLength: s.codeLength ?? 4,
    code: s.code ?? "",
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
  });
  if (plan.problems.some((p) => p.level === "error")) return null;
  const { size, puzzle, marks, box } = plan;
  const label = new Map(marks.map((m) => [m.cell, m.label]));
  // Column 0 is on the left on paper. A right-to-left card starts its rows on
  // the right, so they are reversed there, and the letters fall in the
  // top-right corner as the Hebrew page prints them.
  const rows = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => {
      const i = r * size + c;
      return puzzle[i] ? String(puzzle[i]) : "?" + (label.get(i) || "");
    }),
  );
  const rtl = l === "he";
  const blocks = [{ h: T("np.sheet.title") }];
  const how = s.instructions !== false ? T("np.sheet.how", { size, box: `${box[1]}×${box[0]}` }) : "";
  const howCode = marks.length ? T("np.sheet.howCode") : "";
  if (how || howCode) blocks.push({ p: [how, howCode].filter(Boolean).join(" ") });
  blocks.push({ g: rtl ? rows.map((r) => r.reverse()) : rows, box, num: 1 });
  if (marks.length) {
    blocks.push({ fill: T("np.sheet.code"), f: [marks.length], ltr: 1 });
    blocks.push({ c: marks.map((m) => m.label).join(" "), ltr: 1 });
  }
  return { d: rtl ? "rtl" : "ltr", b: blocks };
}
