// A station's lock code worked out from its answer ("code from the answer" on
// the event page): the station keeps the method (st.codeRule), and its
// players' pages get the rule card, the lock-code challenge's card for this
// answer, so players can work the code out too. The card shows the rule and
// boxes, never the answer. Its settings come from the station each time.
import { convert } from "../tools/lockcode/lockcode.js";
import { stationKey } from "./events.js";

/** Does the station's code still follow from its answer by its rule? */
export function ruleHolds(st) {
  if (!st.codeRule || !String(st.answer || "").trim()) return false;
  return convert(st.answer.split("|")[0], { method: st.codeRule }).code === String(st.code || "").trim();
}

/** Print the rule card with this station? Only while the rule holds, unless turned off. */
export const printsRule = (st) => st.type !== "lock-code" && st.ruleCard !== false && ruleHolds(st);

/**
 * The rule card's settings, kept where the lock-code challenge reads them;
 * returns that key, or null without a card.
 */
export function ruleCardKey(event, st, storage = localStorage) {
  if (!printsRule(st)) return null;
  const key = `${stationKey(event.id, st.id)}.rule`;
  const settings = { answer: st.answer.split("|")[0], method: st.codeRule, gematriaBy: "word", digits: "", instructions: "", paper: "A6", blanks: true, card: true, answerKey: false, phone: false };
  try {
    storage.setItem(key, JSON.stringify(settings));
  } catch {
    return null;
  }
  return key;
}
