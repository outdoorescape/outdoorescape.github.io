// The symbol cipher as a phone card: the message in symbols (drawn on the
// printed page, marked data-fig="message"), boxes for its letters, a box a
// symbol and a group a word, then the key's symbols and letters (the key
// page, data-fig="legend"). The message's letters are not in it.
// See play/PhoneCard.vue.
import "./messages.js";
import { sheetLang, tIn } from "../../i18n.js";
import { symbolsDefaults } from "./defaults.js";
import { planSymbols } from "./symbols.js";

export function symbolsCard(s, lang) {
  // As the editor's default message.
  const message = String(s.message ?? symbolsDefaults(["en", "es"].includes(lang) ? lang : "he").message);
  const plan = planSymbols({
    message,
    set: s.set || "pigpen",
    shuffle: !!s.shuffle,
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
  });
  if (plan.problems.some((p) => p.level === "error")) return null;
  // In the message's language, as the printed pages.
  const T = (key, params) => tIn(plan.rtl ? "he" : sheetLang(message, lang), key, params);

  const lengths = plan.words.map((w) => w.filter((tk) => tk.symbol).length).filter(Boolean);
  const blocks = [];
  if (String(s.title || "").trim()) blocks.push({ h: s.title.trim() });
  blocks.push({ fig: "message" });
  if (lengths.length) blocks.push({ fill: T("symbols.sheet.message"), f: lengths });
  blocks.push({ h: T("symbols.sheet.keyTitle") }, { fig: "legend" });
  return { d: plan.rtl ? "rtl" : "ltr", b: blocks };
}
