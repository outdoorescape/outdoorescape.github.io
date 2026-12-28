// The zebra puzzle as a phone card: the instructions, every category with
// its items (on paper they label the grid), the clues, then the question or
// the code with its boxes, and the grid to work it out in: one block of
// squares for each pair of categories the paper's grid has (same pairs, same
// order), each under a short heading, a tap marking ✗ then ✓. One grid of all
// the blocks would be too narrow on a phone (up to 4 × 5 columns). See
// play/PhoneCard.vue for the blocks.
import "./messages.js";
import { sheetLang, tIn } from "../../i18n.js";
import { gridBlocks, planLogicGrid } from "./logicgrid.js";

export function logicgridCard(s, lang) {
  const plan = planLogicGrid({
    categories: s.categories ?? "",
    ordered: s.ordered ?? 3,
    level: s.level || "medium",
    answer: s.answer || "code",
    askItem: s.askItem ?? 0,
    askCat: s.askCat ?? 1,
    codeCat: s.codeCat ?? 1,
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
  });
  if (plan.problems.some((p) => p.level === "error")) return null;
  // The card speaks the language of the categories (Hebrew, Spanish or English).
  const l = plan.rtl ? "he" : sheetLang(plan.cats.map((c) => `${c.name} ${c.items.join(" ")}`).join(" "), lang);
  const T = (key, params) => tIn(l, key, params);
  const { cats, answer } = plan;
  const cat0 = cats[0].name;
  const blocks = [{ h: T("lg.sheet.title") }];
  if (s.instructions !== false) blocks.push({ p: T("lg.sheet.how", { cat0 }) });
  blocks.push({ l: cats.map((c) => `${c.name}: ${c.items.join(", ")}`) });
  blocks.push({ h: T("lg.sheet.clues") });
  blocks.push({ q: plan.clues.map((c) => ({ n: c.number, x: c.text[l] })) });
  if (answer?.type === "question") {
    // On paper a line to write on: no boxes, as their count would tell the answer's length.
    blocks.push({ p: T("lg.sheet.question", { item: cats[0].items[answer.item], cat: cats[answer.cat].name }), b: 1 });
  } else if (answer?.type === "code") {
    blocks.push({ p: T("lg.sheet.code", { subjects: cats[0].items.join(", "), cat: cats[answer.cat].name }) });
    blocks.push({ l: cats[answer.cat].items.map((it, i) => `${i + 1} ${it}`) });
    blocks.push({ fill: T("lg.sheet.codeIs"), f: [plan.n], ltr: 1 });
  }
  // The paper's grid, a block at a time: rows one category's items, columns another's.
  for (const { rowCat, colCat } of gridBlocks(plan.m).blocks) {
    const rows = cats[rowCat].items;
    const top = cats[colCat].items;
    blocks.push({ p: `${cats[rowCat].name} × ${cats[colCat].name}`, b: 1 });
    blocks.push({ g: rows.map(() => top.map(() => "")), tap: "tick", side: rows, top, vt: 1 });
  }
  return { d: plan.rtl ? "rtl" : "ltr", b: blocks };
}
