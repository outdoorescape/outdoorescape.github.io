// Cipher wheel: two discs with the alphabet around their rims, pinned at the
// centre. Turning the inner disc by k letters gives a shift (Caesar) cipher:
// a message letter on the outer ring sits over its code letter on the inner.

import { alphabetOf, foldAccents } from "../../alphabets.js";

export const ALPHABETS = {
  he: [...alphabetOf("he")],
  en: [...alphabetOf("en")],
  es: [...alphabetOf("es")], // 27 letters, Ñ between N and O
};

const FINALS = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };

export function alphabetFor(text) {
  const he = (text.match(/[א-ת]/g) || []).length;
  const en = (text.match(/[A-Za-z]/g) || []).length;
  return he >= en ? "he" : "en";
}

/**
 * The wheel's alphabet for a message: Hebrew, or Spanish (with Ñ) when a
 * Latin message has Ñ, a Spanish accent or ¿ ¡, else English. Read from the
 * message alone, so the printed wheel and the phone's wheel always agree.
 */
export function wheelAlphabetFor(text) {
  const name = alphabetFor(text);
  return name === "en" && /[ñáéíóúü¿¡]/i.test(text) ? "es" : name;
}

/** The letter as it appears on the wheel, or null if it isn't on it. */
function toWheel(ch, name) {
  if (name === "he") {
    const c = FINALS[ch] || ch;
    return ALPHABETS.he.includes(c) ? c : null;
  }
  // Spanish accents come off (Ñ stays a letter of its own).
  const c = (name === "es" ? foldAccents(ch) : ch).toUpperCase();
  return ALPHABETS[name].includes(c) ? c : null;
}

/** Shift every wheel letter by `shift` places; other characters stay as they are. */
export function shiftText(text, shift, name) {
  const abc = ALPHABETS[name];
  const n = abc.length;
  return [...text]
    .map((ch) => {
      const c = toWheel(ch, name);
      if (c === null) return ch;
      return abc[(((abc.indexOf(c) + shift) % n) + n) % n];
    })
    .join("");
}

export const encode = (text, shift, name) => shiftText(text, shift, name);
export const decode = (text, shift, name) => shiftText(text, -shift, name);

/** Characters of the message that are not on the wheel (digits, foreign letters...). */
export function offWheel(text, name) {
  return [...new Set([...text].filter((ch) => /\S/.test(ch) && toWheel(ch, name) === null && /\p{L}|\p{N}/u.test(ch)))];
}

/**
 * Plan a wheel puzzle.
 * settings: { message, shift (0 = random), seed }
 */
export function planWheel({ message = "", shift = 0, seed = 1 }) {
  const problems = [];
  const text = message.trim();
  if (!text) return { problems: [{ level: "error", code: "no-message" }] };
  const name = wheelAlphabetFor(text);
  const abc = ALPHABETS[name];
  let k = parseInt(shift, 10) || 0;
  if (!k) k = 1 + (Math.imul(seed, 2654435761) >>> 0) % (abc.length - 1);
  k = ((k % abc.length) + abc.length) % abc.length;
  if (k === 0) problems.push({ level: "warning", code: "zero-shift" });
  const missing = offWheel(text, name);
  if (missing.length) problems.push({ level: "warning", code: "off-wheel", chars: missing.join(" ") });
  const cipher = encode(text, k, name);
  return {
    problems,
    name,
    alphabet: abc,
    rtl: name === "he",
    shift: k,
    cipher,
    plain: decode(cipher, k, name),
    // Clue: turn the inner disc until `inner` sits under `outer`.
    clue: { outer: abc[0], inner: abc[k] },
  };
}

/** Disc sizes (mm) that fit both discs on one page, one above the other. */
export function discSizes(frame, { gap = 8, ratio = 0.7 } = {}) {
  const usableH = frame.frameH - 2 * (frame.mark || 0) - gap;
  const outer = Math.min(frame.frameW - 2 * (frame.mark || 0), usableH / (1 + ratio), 180);
  return { outer, inner: outer * ratio, gap };
}
