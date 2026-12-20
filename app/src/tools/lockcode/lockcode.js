// Turning a station's answer (a word or phrase) into the code of a lock.
// Every method works letter by letter, so the players can do it with the
// decoder card in their hands.

export const HE = "אבגדהוזחטיכלמנסעפצקרשת";
export const EN = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const FINALS = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };

export const GEMATRIA = Object.fromEntries(
  [...HE].map((c, i) => [c, i < 10 ? i + 1 : i < 19 ? (i - 8) * 10 : (i - 17) * 100]),
);

// Phone keypads. The Hebrew one is the layout printed on Israeli phones.
export const KEYPAD = {
  en: { 2: "ABC", 3: "DEF", 4: "GHI", 5: "JKL", 6: "MNO", 7: "PQRS", 8: "TUV", 9: "WXYZ" },
  he: { 2: "דהו", 3: "אבג", 4: "מנ", 5: "יכל", 6: "זחט", 7: "רשת", 8: "צק", 9: "סעפ" },
};

export const METHODS = ["position", "digit", "gematria", "keypad", "lengths", "letters"];

/** The answer's letters, final forms made regular, grouped by word. */
export function lettersOf(text) {
  const words = [];
  for (const raw of String(text || "").split(/\s+/)) {
    const w = [...raw.toUpperCase()].map((c) => FINALS[c] || c).filter((c) => HE.includes(c) || EN.includes(c));
    if (w.length) words.push(w);
  }
  return words;
}

/** The answer's words as written (final letters kept), for showing. */
export function wordsAsWritten(text) {
  return String(text || "")
    .split(/\s+/)
    .map((raw) => [...raw.toUpperCase()].filter((c) => HE.includes(FINALS[c] || c) || EN.includes(c)).join(""))
    .filter(Boolean);
}

export function scriptOf(words) {
  const flat = words.flat();
  const he = flat.filter((c) => HE.includes(c)).length;
  return he * 2 >= flat.length && he ? "he" : "en";
}

const position = (c) => (HE.includes(c) ? HE.indexOf(c) + 1 : EN.indexOf(c) + 1);
const keyOf = (c) => {
  for (const pad of Object.values(KEYPAD)) for (const [k, ls] of Object.entries(pad)) if (ls.includes(c)) return k;
  return "";
};
const digitSum = (n) => [...String(n)].reduce((a, d) => a + +d, 0);

/**
 * Convert an answer to a code.
 * method: position (1–22 / 1–26, numbers joined) | digit (each letter's
 * position, reduced to one digit by adding its digits) | gematria (word sums
 * or total) | keypad (phone keys) | lengths (letters in each word) |
 * letters (the letters themselves, for a letter lock).
 * Returns { code, steps: [{ part, value }], problems }.
 */
export function convert(answer, { method = "keypad", gematriaBy = "word", digits = 0 } = {}) {
  const words = lettersOf(answer);
  const problems = [];
  if (!words.length) return { code: "", steps: [], words, script: "he", problems: [{ level: "error", code: "lc-empty" }] };
  const script = scriptOf(words);
  const letters = words.flat();
  const shown = wordsAsWritten(answer);
  const shownLetters = shown.flatMap((w) => [...w]);
  let steps;
  switch (method) {
    case "position":
      steps = letters.map((c) => ({ part: c, value: String(position(c)) }));
      break;
    case "digit":
      steps = letters.map((c) => {
        let n = position(c);
        while (n > 9) n = digitSum(n);
        return { part: c, value: String(n) };
      });
      break;
    case "gematria": {
      if (letters.some((c) => !HE.includes(c))) problems.push({ level: "error", code: "lc-gematria-he" });
      const sum = (w) => w.reduce((a, c) => a + (GEMATRIA[c] || 0), 0);
      steps =
        gematriaBy === "word"
          ? words.map((w, i) => ({ part: shown[i], value: String(sum(w)) }))
          : [{ part: shown.join(" "), value: String(sum(letters)) }];
      break;
    }
    case "keypad":
      steps = letters.map((c) => ({ part: c, value: keyOf(c) }));
      break;
    case "lengths":
      steps = words.map((w, i) => ({ part: shown[i], value: String(w.length) }));
      if (words.some((w) => w.length > 9)) problems.push({ level: "warning", code: "lc-long-word" });
      break;
    default:
      steps = letters.map((c) => ({ part: c, value: c }));
  }
  if (steps.length === letters.length) steps.forEach((st, i) => (st.part = shownLetters[i]));
  const code = steps.map((s) => s.value).join("");
  const want = parseInt(digits, 10) || 0;
  if (want && code.length !== want) {
    problems.push({ level: "warning", code: "lc-length", got: code.length, want });
  }
  return { code, steps, words, script, problems };
}
