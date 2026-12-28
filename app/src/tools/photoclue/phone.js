// "Where is this?" as a phone card: the question, the close-up taken from
// the printed detail card, and its caption. The hint cards print apart (and
// are handed out only to a stuck group), so they stay out of it, as does the
// place's name. See play/PhoneCard.vue.
import "./messages.js";
import { sheetLang } from "../../i18n.js";
import { photoClueDefaults } from "./defaults.js";

export function photoClueCard(s, lang) {
  const def = photoClueDefaults(lang === "en" || lang === "es" ? lang : "he");
  const question = String(s.question ?? def.question).trim();
  const caption = String(s.caption ?? def.caption).trim();
  // The page's direction, as printed (the place's name counts, but isn't shown).
  const text = question + caption + String(s.location ?? "");
  const rtl = sheetLang(text, lang) === "he";
  return {
    d: rtl ? "rtl" : "ltr",
    b: [...(question ? [{ h: question }] : []), { fig: "photo" }, ...(caption ? [{ p: caption, b: 1 }] : [])],
  };
}
