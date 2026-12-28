// Word jumble: the letters of each word are mixed up. Players put every word
// back together, and one square in each is circled: the circled letters, word
// by word, spell the answer. A line may carry a clue after "=":
// "CAMEL = it crosses the desert".

import { foldAccents } from "../../alphabets.js";

export const MAX_WORDS = 12;
const FINALS = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };
const TO_FINAL = Object.fromEntries(Object.entries(FINALS).map(([f, r]) => [r, f]));

function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The letters of a word, capitals and plain (not final) Hebrew forms, nothing else. Accents come off (Á → A); Ñ stays. */
export const lettersOf = (text) =>
  [...foldAccents(String(text).toUpperCase())]
    .map((c) => FINALS[c] || c)
    .filter((c) => /\p{L}/u.test(c) && !/\p{M}/u.test(c));

/** A Hebrew word written out with its final letter. */
export const written = (letters) =>
  letters.map((c, i) => (i === letters.length - 1 && letters.length > 1 && TO_FINAL[c] ? TO_FINAL[c] : c)).join("");

export function parseWords(text) {
  return String(text)
    .split("\n")
    .map((line) => {
      const [word, ...clue] = line.split("=");
      return { letters: lettersOf(word), clue: clue.join("=").trim() };
    })
    .filter((w) => w.letters.length);
}

// Mixed up, and never the word itself (unless every letter is the same).
function scramble(letters, rng) {
  if (new Set(letters).size < 2) return [...letters];
  for (let tries = 0; tries < 30; tries++) {
    const a = [...letters];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    // Not the word, and not the word with only its ends swapped round.
    const same = a.filter((c, i) => c === letters[i]).length;
    if (a.join("") !== letters.join("") && (same < a.length - 2 || a.length < 4)) return a;
  }
  return [...letters].reverse();
}

/**
 * Words for the answer's letters, in order: each letter of the answer from a
 * different word (a matching, so a word that fits several letters goes where
 * it is needed). Returns the words in the answer's order, with the square to
 * circle; words left over follow, with no circle.
 */
export function planJumble({ answer = "", words = "", seed = 1 } = {}) {
  const problems = [];
  const want = lettersOf(answer);
  const list = parseWords(words);
  if (!want.length) problems.push({ level: "error", code: "jb-no-answer" });
  if (!list.length) problems.push({ level: "error", code: "jb-no-words" });
  else if (list.length > MAX_WORDS) problems.push({ level: "error", code: "jb-many", max: MAX_WORDS });
  if (want.length && list.length && list.length < want.length)
    problems.push({ level: "error", code: "jb-few", need: want.length, have: list.length });
  if (problems.length) return { items: [], answer: want, problems };

  // Letter k of the answer → a word that has it.
  const wordOf = new Array(want.length).fill(-1);
  const letterOf = new Array(list.length).fill(-1);
  const tryLetter = (k, seen) => {
    for (let w = 0; w < list.length; w++) {
      if (seen.has(w) || !list[w].letters.includes(want[k])) continue;
      seen.add(w);
      if (letterOf[w] < 0 || tryLetter(letterOf[w], seen)) {
        wordOf[k] = w;
        letterOf[w] = k;
        return true;
      }
    }
    return false;
  };
  const missing = [];
  for (let k = 0; k < want.length; k++) if (!tryLetter(k, new Set())) missing.push(want[k]);
  if (missing.length) {
    problems.push({ level: "error", code: "jb-missing", letters: written(missing).split("").join(", ") });
    return { items: [], answer: want, problems };
  }

  const rng = mulberry32(seed * 2654435761 + want.length);
  const make = (w, k) => {
    const { letters, clue } = list[w];
    // The circle: the answer's letter, at a random one of its places in the word.
    const places = k < 0 ? [] : letters.map((c, i) => (c === want[k] ? i : -1)).filter((i) => i >= 0);
    return { word: letters, clue, mixed: scramble(letters, rng), circle: places.length ? places[Math.floor(rng() * places.length)] : -1, letter: k };
  };
  const items = wordOf.map((w, k) => make(w, k));
  list.forEach((_, w) => letterOf[w] < 0 && items.push(make(w, -1)));
  if (items.length > want.length) problems.push({ level: "warning", code: "jb-extra", n: items.length - want.length });
  return { items, answer: want, problems };
}
