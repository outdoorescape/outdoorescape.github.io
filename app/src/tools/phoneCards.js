// Challenges with a version made for the phone's screen: their settings
// become a "phone card" (headings, text, tables, questions with boxes to
// fill) that the phone game lays out to fit (play/PhoneCard.vue). Only when
// the organisers chose it in the challenge (settings.phone); otherwise the
// phone shows the printed pages. Built in the studio, with the game.
import { acrosticCard } from "./acrostic/phone.js";
import { bookCard } from "./book/phone.js";
import { bullsCard } from "./bulls/phone.js";
import { classicCiphersCard } from "./classic-ciphers/phone.js";
import { crosswordCard } from "./crossword/phone.js";
import { footballCard } from "./football/phone.js";
import { guidebookCard } from "./guidebook/phone.js";
import { jumbleCard } from "./jumble/phone.js";
import { letterMazeCard } from "./lettermaze/phone.js";
import { letterSumsCard } from "./lettersums/phone.js";
import { lockCodeCard } from "./lockcode/phone.js";
import { logicgridCard } from "./logicgrid/phone.js";
import { nonogramCard } from "./nonogram/phone.js";
import { noteCard } from "./note/phone.js";
import { numberPuzzleCard } from "./numberpuzzle/phone.js";
import { pyramidCard } from "./pyramid/phone.js";
import { riddleCardsCard } from "./riddlecards/phone.js";
import { routeCard } from "./route/phone.js";
import { wordsearchCard } from "./wordsearch/phone.js";

// By challenge id. A builder returns null when its card can't stand in for
// the paper (bad settings, or a page that only works printed), and then the
// phone shows the printed pages.
export const PHONE_CARDS = {
  acrostic: acrosticCard,
  "book-cipher": bookCard,
  bulls: bullsCard,
  "classic-ciphers": classicCiphersCard,
  crossword: crosswordCard,
  football: footballCard,
  guidebook: guidebookCard,
  jumble: jumbleCard,
  "letter-maze": letterMazeCard,
  "letter-sums": letterSumsCard,
  "lock-code": lockCodeCard,
  "logic-grid": logicgridCard,
  nonogram: nonogramCard,
  note: noteCard,
  "number-puzzle": numberPuzzleCard,
  pyramid: pyramidCard,
  "riddle-cards": riddleCardsCard,
  route: routeCard,
  "word-search": wordsearchCard,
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
