// Mate in one as a phone card: each board is the printed page's own drawing
// (data-fig="board-1", "board-2"… on ChessTool.vue's puzzle sheets), with its
// words under it as on the paper: the task, which digit or letter of the code
// it gives, and on a landscape card the box for it. A board per page: a line
// between them. All on one page: the boards with their captions. The code and
// the mating moves stay out of it. See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { codeChars } from "./chess.js";

const MAX_BOARDS = 8; // as ChessTool.vue

export function chessCard(s, lang) {
  const by = s.by === "file" ? "file" : "rank";
  const code = codeChars(s.message ?? "435", by);
  if (!code.chars.length || code.bad.length) return null;
  const n = Math.min(code.chars.length, MAX_BOARDS);
  const L = lang === "en" || lang === "es" ? lang : "he";
  const T = (key, params) => tIn(L, key, params);
  const file = by === "file";
  const fig = (k) => ({ fig: `board-${k + 1}`, alt: T("ch.sheet.boardKofN", { k: k + 1, n }) });

  const blocks = [{ h: T("ch.sheet.title") }];
  if ((s.layout ?? "pages") === "one") {
    blocks.push({ p: T("ch.sheet.taskAll"), b: 1 });
    if (n > 1) blocks.push({ p: T(file ? "ch.sheet.allFile" : "ch.sheet.allRank") });
    for (let k = 0; k < n; k++) blocks.push(fig(k), { p: T(file ? "ch.sheet.gridFile" : "ch.sheet.gridRank", { k: k + 1 }) });
    blocks.push({ p: T("ch.sheet.rules") });
  } else {
    const side = s.landscape ?? true;
    for (let k = 0; k < n; k++) {
      const which = n === 1 ? T(file ? "ch.sheet.fileAll" : "ch.sheet.rankAll") : T(file ? "ch.sheet.fileK" : "ch.sheet.rankK", { k: k + 1, n });
      if (k) blocks.push({ hr: 1 });
      blocks.push(fig(k), { p: T("ch.sheet.task"), b: 1 });
      // The landscape card has a box for the answer beside its words.
      blocks.push(side ? { fill: which, f: [1] } : { p: which });
      blocks.push({ p: (n > 1 ? T("ch.sheet.boardKofN", { k: k + 1, n }) + " · " : "") + T("ch.sheet.rules") });
    }
  }
  return { d: L === "he" ? "rtl" : "ltr", b: blocks };
}
