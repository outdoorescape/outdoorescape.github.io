// "Where is this?" as a phone card: the question, the close-up taken from
// the printed detail card, and its caption. The hint cards print apart (and
// are handed out only to a stuck group), so they stay out of it, as does the
// place's name. See play/PhoneCard.vue.
import "./messages.js";

const DEFAULTS = {
  he: { question: "איפה זה?", caption: "מצאו את המקום שבתמונה. שם מחכה לכם הרמז הבא." },
  en: { question: "Where is this?", caption: "Find the place in the picture. Your next clue is waiting there." },
};

export function photoClueCard(s, lang) {
  const def = DEFAULTS[lang === "en" ? "en" : "he"];
  const question = String(s.question ?? def.question).trim();
  const caption = String(s.caption ?? def.caption).trim();
  // The page's direction, as printed (the place's name counts, but isn't shown).
  const text = question + caption + String(s.location ?? "");
  const rtl = text.trim() ? /[\u0590-\u05FF]/.test(text) : lang !== "en";
  return {
    d: rtl ? "rtl" : "ltr",
    b: [...(question ? [{ h: question }] : []), { fig: "photo" }, ...(caption ? [{ p: caption, b: 1 }] : [])],
  };
}
