// The symbol cipher as a phone card: the message in symbols (drawn on the
// printed page, marked data-fig="message"), boxes for its letters, a box a
// symbol and a group a word, then the key's symbols and letters (the key
// page, data-fig="legend"). The message's letters are not in it.
// See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { planSymbols } from "./symbols.js";

// As SymbolsTool.vue's default message.
const MESSAGE = { he: "המפתח מתחת לסלע הפטרייה", en: "The key is under the mushroom rock" };

export function symbolsCard(s, lang) {
  const plan = planSymbols({
    message: String(s.message ?? MESSAGE[lang === "en" ? "en" : "he"]),
    set: s.set || "pigpen",
    shuffle: !!s.shuffle,
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
  });
  if (plan.problems.some((p) => p.level === "error")) return null;
  // In the message's language, as the printed pages.
  const T = (key, params) => tIn(plan.rtl ? "he" : "en", key, params);

  const lengths = plan.words.map((w) => w.filter((tk) => tk.symbol).length).filter(Boolean);
  const blocks = [];
  if (String(s.title || "").trim()) blocks.push({ h: s.title.trim() });
  blocks.push({ fig: "message" });
  if (lengths.length) blocks.push({ fill: T("symbols.sheet.message"), f: lengths });
  blocks.push({ h: T("symbols.sheet.keyTitle") }, { fig: "legend" });
  return { d: plan.rtl ? "rtl" : "ltr", b: blocks };
}
