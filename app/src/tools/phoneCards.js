// Challenges with a version made for the phone's screen: their settings
// become a "phone card" (headings, text, tables, questions with boxes to
// fill) that the phone game lays out to fit (play/PhoneCard.vue). Only when
// the organisers chose it in the challenge (settings.phone); otherwise the
// phone shows the printed pages. Built in the studio, with the game.
import { footballCard } from "./football/phone.js";
import { guidebookCard } from "./guidebook/phone.js";

export const PHONE_CARDS = {
  football: footballCard,
  guidebook: guidebookCard,
};

/** The station's phone card, or null. lang: the game's language. */
export function phoneCardOf(st, settings, lang) {
  const make = PHONE_CARDS[st.type];
  if (!make || !settings?.phone) return null;
  try {
    return make(settings, lang);
  } catch {
    return null;
  }
}
