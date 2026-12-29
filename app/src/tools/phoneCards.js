// Challenges with a version made for the phone's screen: their settings
// become a "phone card" (headings, text, tables, questions with boxes to
// fill) that the phone game lays out to fit (play/PhoneCard.vue). Only when
// the organisers chose it in the challenge (settings.phone); otherwise the
// phone shows the printed pages. Built in the studio, with the game.
import { acrosticCard } from "./acrostic/phone.js";
import { bookCard } from "./book/phone.js";
import { bullsCard } from "./bulls/phone.js";
import { chessCard } from "./chess/phone.js";
import { classicCiphersCard } from "./classic-ciphers/phone.js";
import { clocksCard } from "./clocks/phone.js";
import { countCard } from "./count/phone.js";
import { crosswordCard } from "./crossword/phone.js";
import { footballCard } from "./football/phone.js";
import { guidebookCard } from "./guidebook/phone.js";
import { jumbleCard } from "./jumble/phone.js";
import { knightCard } from "./knight/phone.js";
import { letterMazeCard } from "./lettermaze/phone.js";
import { letterSumsCard } from "./lettersums/phone.js";
import { lockCodeCard } from "./lockcode/phone.js";
import { logicgridCard } from "./logicgrid/phone.js";
import { mapCard } from "./map/phone.js";
import { matchstickCard } from "./matchstick/phone.js";
import { nonogramCard } from "./nonogram/phone.js";
import { noteCard } from "./note/phone.js";
import { numberPuzzleCard } from "./numberpuzzle/phone.js";
import { pentominoCard } from "./pentomino/phone.js";
import { tangramCard } from "./tangram/phone.js";
import { huntOk, planHunt } from "./taghunt/taghunt.js";
import { photoClueCard } from "./photoclue/phone.js";
import { pictureDiffCard } from "./picturediff/phone.js";
import { pictureSumsCard } from "./picturesums/phone.js";
import { pyramidCard } from "./pyramid/phone.js";
import { riddleCardsCard } from "./riddlecards/phone.js";
import { routeCard } from "./route/phone.js";
import { routeMapCard } from "./routemap/phone.js";
import { shadowsCard } from "./shadows/phone.js";
import { sunCard } from "./sun/phone.js";
import { symbolsCard } from "./symbols/phone.js";
import { wordsearchCard } from "./wordsearch/phone.js";
import { withDefaults } from "./toolDefaults.js";
import { wheelOf } from "../play/gamelink.js";
import { scytaleOf, sliderOf } from "../play/phonePuzzles.js";

// By challenge id. A builder returns null when its card can't stand in for
// the paper (bad settings, or a page that only works printed), and then the
// phone shows the printed pages.
export const PHONE_CARDS = {
  acrostic: acrosticCard,
  "book-cipher": bookCard,
  bulls: bullsCard,
  chess: chessCard,
  "classic-ciphers": classicCiphersCard,
  clocks: clocksCard,
  count: countCard,
  crossword: crosswordCard,
  football: footballCard,
  guidebook: guidebookCard,
  jumble: jumbleCard,
  knight: knightCard,
  "letter-maze": letterMazeCard,
  "letter-sums": letterSumsCard,
  "lock-code": lockCodeCard,
  "logic-grid": logicgridCard,
  map: mapCard,
  matchstick: matchstickCard,
  nonogram: nonogramCard,
  note: noteCard,
  "number-puzzle": numberPuzzleCard,
  pentomino: pentominoCard,
  tangram: tangramCard,
  "photo-clue": photoClueCard,
  "picture-diff": pictureDiffCard,
  "picture-sums": pictureSumsCard,
  pyramid: pyramidCard,
  "riddle-cards": riddleCardsCard,
  route: routeCard,
  "route-map": routeMapCard,
  shadows: shadowsCard,
  sun: sunCard,
  symbols: symbolsCard,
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

// Challenges the phone plays its own way (a turning wheel, sliding sheets, a
// strip on a rod, a slider's strip): see play/gamelink.js and play/phonePuzzles.js.
const PHONE_VIEWS = new Set(["wheel", "overlay", "scytale", "slider", "tag-hunt"]);

/** Can this challenge be played on the phone's screen instead of paper? */
export const hasPhoneVersion = (type) => !!PHONE_CARDS[type] || PHONE_VIEWS.has(type);

/**
 * Where a station plays, for a mixed game's overview: "none" (paper only),
 * "paper" (it could be on the phone), "phone", or "stays" (chosen, but its
 * settings need the paper, as a route printed apart: the phone shows its
 * pages then).
 */
export function phoneChoice(st, settings, lang) {
  if (!hasPhoneVersion(st.type)) return "none";
  if (!settings?.phone) return "paper";
  // A challenge never opened has only the phone choice saved: what it starts with fills in the rest.
  const full = withDefaults(st.type, settings, lang);
  return playsOnPhone(st, full, lang) ? "phone" : "stays";
}

// Whether the phone can show it, made the way the phone game makes it.
function playsOnPhone(st, settings, lang) {
  if (PHONE_CARDS[st.type]) return !!phoneCardOf(st, settings, lang);
  if (st.type === "wheel") return !!wheelOf(st, () => settings);
  if (st.type === "scytale") return !!scytaleOf(st, () => settings);
  if (st.type === "slider") return !!sliderOf(st, () => settings);
  // A tag hunt: pieces the phone can hold, one per tag.
  if (st.type === "tag-hunt") return huntOk(planHunt(settings));
  // Two transparencies: the phone draws the message, so there must be one.
  if (st.type === "overlay") return !!String(settings.message || "").trim();
  return true;
}
