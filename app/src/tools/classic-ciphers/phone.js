// The cipher sheet as a phone card: each word of the message in code with a
// box under it for every letter (as the cells on paper), the instructions
// and the hint or key table the organisers chose. See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { ALPHABETS, chunkTable, planCiphers } from "./ciphers.js";

export function classicCiphersCard(s, lang) {
  const plan = planCiphers({ message: s.message ?? "", method: s.method || "atbash", shift: s.shift ?? 3 });
  if (plan.problems.some((p) => p.level === "error")) return null;
  const l = plan.rtl ? "he" : "en";
  const T = (key, params) => tIn(l, key, params);
  const help = s.help || "table";
  const n = ALPHABETS[plan.script].length;
  const shift = (((parseInt(s.shift ?? 3, 10) || 0) % n) + n) % n;
  const sums = plan.numeric && s.sums;
  const blocks = [{ h: String(s.title || "").trim() || T("cc.sheet.title." + plan.method) }];
  // A word: its codes (numbers apart by spaces, letters too, so each sits over its box).
  blocks.push({
    q: plan.words.map((w, i) => {
      const count = w.filter((it) => it.letter).length;
      const x = w.map((it) => it.code).join(" ") + (sums ? `  = ${plan.wordSums[i]}` : "");
      return { n: i + 1, x, ...(count ? { f: [count] } : {}) };
    }),
  });
  blocks.push({ p: T("cc.sheet.how") });
  if (help === "name") blocks.push({ p: T("cc.sheet.hint." + plan.method, { shift }) });
  if (help === "table") {
    // The key, in short rows of letters with their codes underneath, as on paper.
    const plain = T("cc.sheet.plain");
    const code = T(plan.numeric ? "cc.sheet.value" : "cc.sheet.code");
    for (const chunk of chunkTable(plan.table, 7)) {
      blocks.push({ t: { h: [plain, ...chunk.map((r) => r.plain)], r: [[code, ...chunk.map((r) => String(r.code))]] } });
    }
  }
  return { d: plan.rtl ? "rtl" : "ltr", b: blocks };
}
