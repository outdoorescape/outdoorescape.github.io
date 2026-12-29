// What each challenge that can be played on the phone starts with, by
// challenge id. A station keeps its settings only once its editor changes
// something. Before that, a station switched to the phone from the overview
// has only that choice saved, so the phone game fills in the rest from here,
// the same way the editor does.
import { acrosticDefaults } from "./acrostic/defaults.js";
import { bookDefaults } from "./book/defaults.js";
import { bullsDefaults } from "./bulls/defaults.js";
import { chessDefaults } from "./chess/defaults.js";
import { classicCiphersDefaults } from "./classic-ciphers/defaults.js";
import { clocksDefaults } from "./clocks/defaults.js";
import { countDefaults } from "./count/defaults.js";
import { crosswordDefaults } from "./crossword/defaults.js";
import { footballDefaults } from "./football/defaults.js";
import { guidebookDefaults } from "./guidebook/defaults.js";
import { jumbleDefaults } from "./jumble/defaults.js";
import { knightDefaults } from "./knight/defaults.js";
import { letterMazeDefaults } from "./lettermaze/defaults.js";
import { letterSumsDefaults } from "./lettersums/defaults.js";
import { lockCodeDefaults } from "./lockcode/defaults.js";
import { logicGridDefaults } from "./logicgrid/defaults.js";
import { mapDefaults } from "./map/defaults.js";
import { matchstickDefaults } from "./matchstick/defaults.js";
import { nonogramDefaults } from "./nonogram/defaults.js";
import { noteDefaults } from "./note/defaults.js";
import { numberPuzzleDefaults } from "./numberpuzzle/defaults.js";
import { overlayDefaults } from "./overlay/defaults.js";
import { pentominoDefaults } from "./pentomino/defaults.js";
import { tangramDefaults } from "./tangram/defaults.js";
import { tagHuntDefaults } from "./taghunt/defaults.js";
import { photoClueDefaults } from "./photoclue/defaults.js";
import { pictureDiffDefaults } from "./picturediff/defaults.js";
import { pictureSumsDefaults } from "./picturesums/defaults.js";
import { pyramidDefaults } from "./pyramid/defaults.js";
import { riddleCardsDefaults } from "./riddlecards/defaults.js";
import { routeDefaults } from "./route/defaults.js";
import { routeMapDefaults } from "./routemap/defaults.js";
import { scytaleDefaults } from "./scytale/defaults.js";
import { shadowsDefaults } from "./shadows/defaults.js";
import { sliderDefaults } from "./slider/defaults.js";
import { sunDefaults } from "./sun/defaults.js";
import { symbolsDefaults } from "./symbols/defaults.js";
import { wheelDefaults } from "./wheel/defaults.js";
import { wordSearchDefaults } from "./wordsearch/defaults.js";

/** challenge id → (lang) => the settings a new station starts with. */
export const TOOL_DEFAULTS = {
  acrostic: acrosticDefaults,
  "book-cipher": bookDefaults,
  bulls: bullsDefaults,
  chess: chessDefaults,
  "classic-ciphers": classicCiphersDefaults,
  clocks: clocksDefaults,
  count: countDefaults,
  crossword: crosswordDefaults,
  football: footballDefaults,
  guidebook: guidebookDefaults,
  jumble: jumbleDefaults,
  knight: knightDefaults,
  "letter-maze": letterMazeDefaults,
  "letter-sums": letterSumsDefaults,
  "lock-code": lockCodeDefaults,
  "logic-grid": logicGridDefaults,
  map: mapDefaults,
  matchstick: matchstickDefaults,
  nonogram: nonogramDefaults,
  note: noteDefaults,
  "number-puzzle": numberPuzzleDefaults,
  overlay: overlayDefaults,
  pentomino: pentominoDefaults,
  tangram: tangramDefaults,
  "tag-hunt": tagHuntDefaults,
  "photo-clue": photoClueDefaults,
  "picture-diff": pictureDiffDefaults,
  "picture-sums": pictureSumsDefaults,
  pyramid: pyramidDefaults,
  "riddle-cards": riddleCardsDefaults,
  route: routeDefaults,
  "route-map": routeMapDefaults,
  scytale: scytaleDefaults,
  shadows: shadowsDefaults,
  slider: sliderDefaults,
  sun: sunDefaults,
  symbols: symbolsDefaults,
  wheel: wheelDefaults,
  "word-search": wordSearchDefaults,
};

/** A station's settings with what it starts with filled in under them. */
export function withDefaults(type, settings, lang = "he") {
  const make = TOOL_DEFAULTS[type];
  return make ? { ...make(["en", "es"].includes(lang) ? lang : "he"), ...(settings || {}) } : settings || {};
}
