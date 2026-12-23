// A station's lock code worked out from its answer ("code from the answer" on
// the event page): the station keeps the method (st.codeRule), and its
// players' pages get the rule card, the lock-code challenge's card for this
// answer, so players can work the code out too. The card shows the rule and
// boxes, never the answer. Its settings come from the station each time.
import { convert, GEMATRIA, lettersOf } from "../tools/lockcode/lockcode.js";
import { stationKey } from "./events.js";

/** Does the station's code still follow from its answer by its rule? */
export function ruleHolds(st) {
  if (!st.codeRule || !String(st.answer || "").trim()) return false;
  return convert(st.answer.split("|")[0], { method: st.codeRule }).code === String(st.code || "").trim();
}

/** Print the rule card with this station? Only while the rule holds, unless turned off. */
export const printsRule = (st) => st.type !== "lock-code" && st.ruleCard !== false && ruleHolds(st);

/** The organisers' page for the rule (answer → code, step by step): whenever it holds, card or not. */
export const keepsRule = (st) => st.type !== "lock-code" && ruleHolds(st);

/**
 * The rule card's settings, kept where the lock-code challenge reads them;
 * returns that key, or null without a card. With { key: true }, the same
 * settings for the organisers' answer page, printed even without the card.
 */
export function ruleCardKey(event, st, storage = localStorage, { key: forKey = false } = {}) {
  if (!(forKey ? keepsRule(st) : printsRule(st))) return null;
  const key = `${stationKey(event.id, st.id)}.rule`;
  // answerKey: the players' pages take only the card (role puzzle); the
  // organisers' take the answer page (role key).
  const settings = { answer: st.answer.split("|")[0], method: st.codeRule, gematriaBy: "word", digits: "", instructions: "", paper: "A6", blanks: true, card: true, answerKey: true, phone: false };
  try {
    storage.setItem(key, JSON.stringify(settings));
  } catch {
    return null;
  }
  return key;
}

/**
 * How the answer becomes the code, for the organisers' sheets: the method and
 * its working, a list of parts, each [letters, value]. Gematria: a part a
 * word, its letters' values summed ("מ40 + ג3 + … = 156"); otherwise a part a
 * letter ("מ6 ג4 …"). null when the rule doesn't hold.
 */
export function ruleWorking(st) {
  if (!keepsRule(st)) return null;
  const { steps, code } = convert(st.answer.split("|")[0], { method: st.codeRule });
  const parts =
    st.codeRule === "gematria"
      ? steps.map((x) => ({ terms: lettersOf(x.part).flat().map((c) => [c, String(GEMATRIA[c] || 0)]), total: x.value }))
      : [{ terms: steps.map((x) => [x.part, x.part === x.value ? "" : x.value]), total: "" }];
  return { method: st.codeRule, parts, code };
}

/** The working as one line of text (the terms joined), e.g. for a test or a note. */
export const workingText = (w) => w.parts.map((p) => p.terms.map(([c, v]) => c + v).join(w.method === "gematria" ? " + " : " ") + (p.total ? ` = ${p.total}` : "")).join(" · ");
