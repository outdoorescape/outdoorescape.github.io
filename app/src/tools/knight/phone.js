// The knight's path as a phone card, in the printed page's order: how a
// knight jumps (the words, or the page's own picture, data-fig="moves"), where
// to start, then the lettered board itself (data-fig="board", the puzzle
// sheet's board in KnightTool.vue, without the path). The paper has no boxes,
// so neither does the card; the message stays out of it. See play/PhoneCard.vue.
import "./messages.js";
import { sheetLang, tIn } from "../../i18n.js";
import { knightDefaults } from "./defaults.js";
import { planKnight, squareName } from "./knight.js";

export function knightCard(s, lang) {
  const plan = planKnight({
    message: String(s.message ?? knightDefaults(lang).message),
    size: parseInt(s.size, 10) || 0,
    decoys: s.decoys ?? "some",
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
  });
  if (plan.problems.some((p) => p.level === "error")) return null;
  const L = plan.rtl ? "he" : sheetLang(s.message ?? knightDefaults(lang).message, lang === "he" ? "en" : lang);
  const T = (key, params) => tIn(L, key, params);
  // Settings saved before "how": the instructions were a checkbox.
  const how = s.instructions === false ? "none" : s.how ?? "words";
  const start = s.start ?? "star";

  const blocks = [{ h: T("kn.sheet.title") }];
  if (how === "words") blocks.push({ p: T("kn.sheet.how") });
  else if (how === "picture") blocks.push({ fig: "moves", alt: T("kn.howPicture") });
  // The knight on the board speaks for itself when the moves are drawn.
  if (!(start === "knight" && how === "picture")) {
    const text =
      start === "coord"
        ? T("kn.sheet.startAt", { square: squareName(plan.n, plan.start) })
        : T(start === "knight" ? "kn.sheet.startKnight" : "kn.sheet.startStar");
    blocks.push({ p: text, b: 1 });
  }
  blocks.push({ fig: "board", alt: T("kn.pagePuzzle") });
  return { d: plan.rtl ? "rtl" : "ltr", b: blocks };
}
