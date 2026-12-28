// The lock code's decoder card for the phone: the instruction, the decoder
// (the phone keys, or each letter with its value), boxes for the answer and
// for the code. The answer and the code stay out of it. See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { alphabetOf } from "../../alphabets.js";
import { convert, GEMATRIA, HE, KEYPAD } from "./lockcode.js";

const chunk = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));

export function lockCodeCard(s, lang) {
  const method = s.method || "keypad";
  const gematriaBy = s.gematriaBy || "word";
  const result = convert(s.answer ?? "", { method, gematriaBy, digits: s.digits, latin: s.latin });
  if (result.problems.some((p) => p.level === "error")) return null;
  const l = result.words.length ? result.script : lang === "en" || lang === "es" ? lang : "he";
  const T = (key, params) => tIn(l, key, params);
  const howKey = method === "gematria" ? (gematriaBy === "word" ? "lc.sheet.gematriaWord" : "lc.sheet.gematriaAll") : `lc.sheet.${method}`;

  const blocks = [{ h: T("lc.sheet.title") }, { p: String(s.instructions || "").trim() || T(howKey) }];
  if (s.card !== false) {
    // A table with no head: the keypad's rows, or the letters four to a row.
    if (method === "keypad") {
      const pad = KEYPAD[l];
      const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].map((k) => (pad[k] ? `${k} ${pad[k]}` : k));
      // 1 on the left, as on a phone, also when the card reads right to left.
      blocks.push({ t: { h: [], r: chunk(keys, 3).map((r) => (l === "he" ? r.reverse() : r)) } });
    } else if (method === "gematria" || method === "position" || method === "digit") {
      const pairs = method === "gematria" ? [...HE].map((c) => [c, GEMATRIA[c]]) : [...alphabetOf(l)].map((c, i) => [c, i + 1]);
      blocks.push({ t: { h: [], r: chunk(pairs.map(([c, v]) => `${c} = ${v}`), 4) } });
    }
  }
  if (s.blanks !== false) blocks.push({ fill: T("lc.sheet.answer"), f: result.words.map((w) => w.length) });
  // A letter lock reads in the answer's direction; digits left to right.
  blocks.push({ fill: T("lc.sheet.code"), f: [result.code.length], ...(method === "letters" ? {} : { ltr: 1 }) });
  return { d: l === "he" ? "rtl" : "ltr", b: blocks };
}
