// Acrostic: a message hidden in an ordinary-looking text, as the first letter
// of each line, the first letter of each word, or every nth letter. The
// organiser writes the text; this checks that it really spells the message
// and shows where it doesn't.
import { normalize } from "../lettermaze/maze.js";

export const MODES = ["lines", "words", "nth"];

// Final Hebrew letters count as their ordinary form.
const FINALS = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };
export const fold = (ch) => FINALS[ch] || ch;
const isLetter = (ch) => /[\p{L}\p{N}]/u.test(ch);

/** The message's letters, folded, as an array. */
export const messageLetters = (message) => normalize(message).map(fold);

/**
 * The text cut into units (lines or words), each with where its hidden letter
 * sits, or for "nth" the positions of every nth letter.
 * Returns { units: [{ text, at, letter }], marks: Set of character indexes }.
 */
export function hiddenLetters(text, mode, n = 3) {
  const chars = [...String(text ?? "")];
  const units = [];
  if (mode === "nth") {
    const step = Math.max(2, Math.min(20, parseInt(n, 10) || 3));
    let count = 0;
    chars.forEach((ch, i) => {
      if (!isLetter(ch)) return;
      count++;
      if (count % step === 0) units.push({ at: i, letter: fold(normalize(ch)[0] || ch) });
    });
    return units;
  }
  let i = 0;
  while (i < chars.length) {
    // Skip to the start of the next unit.
    const sep = mode === "lines" ? (ch) => ch === "\n" : (ch) => /\s/.test(ch);
    while (i < chars.length && sep(chars[i])) i++;
    if (i >= chars.length) break;
    const start = i;
    while (i < chars.length && !sep(chars[i])) i++;
    const unit = chars.slice(start, i).join("");
    let at = -1;
    for (let k = start; k < i; k++) {
      if (isLetter(chars[k])) {
        at = k;
        break;
      }
    }
    if (at >= 0) units.push({ at, letter: fold(normalize(chars[at])[0] || chars[at]), text: unit });
  }
  return units;
}

/**
 * Check a text against the message. Returns
 * { target, units: [{ at, letter, expected, ok }], ok, problems }.
 */
export function checkAcrostic({ message, text, mode = "lines", n = 3 }) {
  const target = messageLetters(message);
  const found = hiddenLetters(text, mode, n);
  const problems = [];
  if (!target.length) problems.push({ level: "error", code: "ac-no-message" });
  if (!String(text ?? "").trim()) problems.push({ level: "error", code: "ac-no-text" });
  const units = found.map((u, i) => ({ ...u, expected: target[i] ?? null, ok: target[i] != null && u.letter === target[i] }));
  const wrong = units.filter((u) => u.expected != null && !u.ok).length;
  const missing = Math.max(0, target.length - found.length);
  const extra = Math.max(0, found.length - target.length);
  if (target.length && String(text ?? "").trim()) {
    if (wrong) problems.push({ level: "error", code: "ac-wrong", count: wrong });
    if (missing) problems.push({ level: "error", code: `ac-missing-${mode}`, count: missing, next: target.slice(found.length, found.length + 8).join(" ") });
    if (extra && mode !== "nth") problems.push({ level: "warning", code: `ac-extra-${mode}`, count: extra });
  }
  return { target, units, ok: !problems.some((p) => p.level === "error"), problems };
}

/**
 * The text as runs for display: plain stretches and hidden letters, so the
 * puzzle page can print it as it is and the key can mark the letters.
 */
export function runs(text, units) {
  const chars = [...String(text ?? "")];
  const marks = new Map(units.map((u) => [u.at, u]));
  const out = [];
  let cur = "";
  chars.forEach((ch, i) => {
    if (marks.has(i)) {
      if (cur) out.push({ text: cur });
      cur = "";
      out.push({ text: ch, mark: marks.get(i) });
    } else cur += ch;
  });
  if (cur) out.push({ text: cur });
  return out;
}

/** A starting text: one line per message letter, for the organiser to rewrite. */
export function skeleton(message, mode) {
  const letters = messageLetters(message);
  if (mode === "lines") return letters.map((l) => `${l}…`).join("\n");
  if (mode === "words") return letters.map((l) => `${l}…`).join(" ");
  return "";
}
