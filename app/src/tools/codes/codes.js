// Morse, Braille, tap code, flag semaphore, maritime signal flags, binary
// and pigpen: tables and encoding.
// Hebrew Morse and Hebrew Braille follow the standard tables (Braille as in
// unpointed text: final forms share the regular letter's cell, and it reads
// left to right). Tap code has no Hebrew standard: the 22 letters fill a
// 5 × 5 square in order, printed on the key sheet.
// Spanish: Morse has Ñ (--.--) and Spanish Braille has its own cells for
// á é í ó ú ü and ñ. Morse drops the accents; the other codes have no Ñ, so
// they drop the accents and write Ñ as N (the key sheet says so).
import { foldAccents } from "../../alphabets.js";
import { markRow, messageWords } from "../../print/rows.js";

// The example message a new station starts with (the editor shows it, the
// sheet prints it, and the phone flashes it until it's changed).
export const DEFAULT_MESSAGE = { he: "חפשו מתחת לסלע", en: "Look under the rock", es: "Buscad bajo la roca" };

export const MORSE = {
  A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..", J: ".---",
  K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-",
  U: "..-", V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..",
  0: "-----", 1: ".----", 2: "..---", 3: "...--", 4: "....-", 5: ".....", 6: "-....", 7: "--...", 8: "---..", 9: "----.",
  א: ".-", ב: "-...", ג: "--.", ד: "-..", ה: "---", ו: ".", ז: "--..", ח: "....", ט: "..-", י: "..",
  כ: "-.-", ל: ".-..", מ: "--", נ: "-.", ס: "-.-.", ע: ".---", פ: ".--.", צ: ".--", ק: "--.-", ר: ".-.",
  ש: "...", ת: "-",
  Ñ: "--.--",
};

// Braille cells as Unicode braille characters (U+2800 + dot bits).
export const BRAILLE = {
  A: "⠁", B: "⠃", C: "⠉", D: "⠙", E: "⠑", F: "⠋", G: "⠛", H: "⠓", I: "⠊", J: "⠚",
  K: "⠅", L: "⠇", M: "⠍", N: "⠝", O: "⠕", P: "⠏", Q: "⠟", R: "⠗", S: "⠎", T: "⠞",
  U: "⠥", V: "⠧", W: "⠺", X: "⠭", Y: "⠽", Z: "⠵",
  א: "⠁", ב: "⠧", ג: "⠛", ד: "⠙", ה: "⠓", ו: "⠺", ז: "⠵", ח: "⠭", ט: "⠞", י: "⠚",
  כ: "⠡", ל: "⠇", מ: "⠍", נ: "⠝", ס: "⠎", ע: "⠫", פ: "⠋", צ: "⠮", ק: "⠟", ר: "⠗",
  ש: "⠩", ת: "⠹",
  // Spanish Braille
  Á: "⠷", É: "⠮", Í: "⠌", Ó: "⠬", Ú: "⠾", Ü: "⠳", Ñ: "⠻",
};
export const NUMBER_SIGN = "⠼";
// Digits are the letters a–j after the number sign.
const DIGIT_CELLS = { 1: "⠁", 2: "⠃", 3: "⠉", 4: "⠙", 5: "⠑", 6: "⠋", 7: "⠛", 8: "⠓", 9: "⠊", 0: "⠚" };

/** Raised dots (1–6) of a braille character. */
export function brailleDots(cell) {
  const bits = cell.codePointAt(0) - 0x2800;
  return [1, 2, 3, 4, 5, 6].filter((d) => bits & (1 << (d - 1)));
}

// Tap code squares, row by row. Latin: the classic square, with K tapped as C.
export const TAP = {
  en: ["ABCDE", "FGHIJ", "LMNOP", "QRSTU", "VWXYZ"],
  he: ["אבגדה", "וזחטי", "כלמנס", "עפצקר", "שת"],
  es: ["ABCDE", "FGHIJ", "LMNOP", "QRSTU", "VWXYZ"],
};

// Flag semaphore, as the viewer sees the signaller. Each arm points in one of
// eight directions, counted clockwise from straight down: 0 down, 1 down-left,
// 2 left, 3 up-left, 4 up, 5 up-right, 6 right, 7 down-right.
export const SEMAPHORE = {
  A: [0, 1], B: [0, 2], C: [0, 3], D: [0, 4], E: [0, 5], F: [0, 6], G: [0, 7],
  H: [1, 2], I: [1, 3], K: [1, 4], L: [1, 5], M: [1, 6], N: [1, 7],
  O: [2, 3], P: [2, 4], Q: [2, 5], R: [2, 6], S: [2, 7],
  T: [3, 4], U: [3, 5], Y: [3, 6],
  J: [4, 6], V: [4, 7], W: [5, 6], X: [5, 7], Z: [6, 7],
};
export const SEMAPHORE_NUMBER = [4, 5];
// After the numeral sign, A–I are 1–9 and K is 0.
const SEMAPHORE_DIGITS = { 1: "A", 2: "B", 3: "C", 4: "D", 5: "E", 6: "F", 7: "G", 8: "H", 9: "I", 0: "K" };

// International maritime signal flags, as colour fields on a 3 × 2 flag
// (hoist on the left). Each entry lists the shapes to draw over the first colour.
const R = "#d22", W = "#fff", B = "#1f4fa8", Y = "#f6c800", K = "#111";
export const FLAGS = {
  A: { bg: W, parts: [["vband", B, 1 / 2, 1]], swallow: true },
  B: { bg: R, parts: [], swallow: true },
  C: { bg: B, parts: [["hband", W, 1 / 5, 4 / 5], ["hband", R, 2 / 5, 3 / 5]] },
  D: { bg: Y, parts: [["hband", B, 1 / 4, 3 / 4]] },
  E: { bg: B, parts: [["hband", R, 1 / 2, 1]] },
  F: { bg: W, parts: [["diamond", R]] },
  G: { bg: Y, parts: [["vband", B, 1 / 6, 2 / 6], ["vband", B, 3 / 6, 4 / 6], ["vband", B, 5 / 6, 1]] },
  H: { bg: W, parts: [["vband", R, 1 / 2, 1]] },
  I: { bg: Y, parts: [["disc", K]] },
  J: { bg: B, parts: [["hband", W, 1 / 3, 2 / 3]] },
  K: { bg: Y, parts: [["vband", B, 1 / 2, 1]] },
  L: { bg: Y, parts: [["quarter", K, 1, 0], ["quarter", K, 0, 1]] },
  M: { bg: B, parts: [["saltire", W]] },
  N: { bg: B, parts: [["checks", W]] },
  O: { bg: Y, parts: [["upperFly", R]] },
  P: { bg: B, parts: [["square", W]] },
  Q: { bg: Y, parts: [] },
  R: { bg: R, parts: [["cross", Y]] },
  S: { bg: W, parts: [["square", B]] },
  T: { bg: R, parts: [["vband", W, 1 / 3, 2 / 3], ["vband", B, 2 / 3, 1]] },
  U: { bg: R, parts: [["quarter", W, 1, 0], ["quarter", W, 0, 1]] },
  V: { bg: W, parts: [["saltire", R]] },
  W: { bg: B, parts: [["inset", W, 1 / 6], ["inset", R, 1 / 3]] },
  X: { bg: W, parts: [["cross", B]] },
  Y: { bg: Y, parts: [["diagonals", R]] },
  Z: { bg: Y, parts: [["tri", K, "hoist"], ["tri", B, "fly"], ["tri", R, "bottom"]] },
};

// Pigpen: two noughts-and-crosses grids (the second with dots) and two
// crosses (the second with dots). Cell 0–8 of a grid runs row by row; the
// cross's cells are 0 top, 1 left, 2 right, 3 bottom.
const PIGPEN_LATIN = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export function pigpenOf(letter) {
  const i = PIGPEN_LATIN.indexOf(letter);
  if (i < 0) return null;
  if (i < 9) return { grid: true, cell: i, dot: false };
  if (i < 18) return { grid: true, cell: i - 9, dot: true };
  if (i < 22) return { grid: false, cell: i - 18, dot: false };
  return { grid: false, cell: i - 22, dot: true };
}

// Codes with no Hebrew standard give the 22 letters the first 22 Latin signs,
// in order; the key sheet shows them.
const LATIN = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const HEBREW_ABC = "אבגדהוזחטיכלמנסעפצקרשת";
const BY_ORDER = (ch, script) => (script === "he" ? LATIN[HEBREW_ABC.indexOf(ch)] : LATIN.includes(ch) ? ch : null);
// Spanish letters each code keeps as they are: the rest lose their accents, and
// in a code with no Ñ it's written as N.
const SPANISH_KEEP = { morse: "Ñ", braille: "ÁÉÍÓÚÜÑ" };

/** Binary: Latin letters and digits as 8-bit ASCII; Hebrew letters by their place (1–22) in 5 bits. */
function binaryOf(ch, script) {
  if (script === "he") {
    const i = HEBREW_ABC.indexOf(ch);
    return i >= 0 ? (i + 1).toString(2).padStart(5, "0") : null;
  }
  return /^[A-Z0-9]$/.test(ch) ? ch.charCodeAt(0).toString(2).padStart(8, "0") : null;
}

const FINALS = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };
const HEBREW = /[\u05D0-\u05EA]/;

/** Capitals for Latin, regular forms for Hebrew finals, no niqqud. */
function prepare(text, script, code) {
  if (script === "es") {
    const keep = SPANISH_KEEP[code] || "";
    return [...text.normalize("NFC").toLocaleUpperCase("es")].map((ch) => {
      if (keep.includes(ch)) return ch;
      const plain = foldAccents(ch).replace("Ñ", "N").normalize("NFD").replace(/\p{M}/gu, "");
      return FINALS[plain] || plain;
    });
  }
  return [...text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleUpperCase("en")].map((ch) => FINALS[ch] || ch);
}

function tapOf(ch, script) {
  const c = script !== "he" && ch === "K" ? "C" : ch;
  const rows = TAP[script];
  for (let r = 0; r < rows.length; r++) {
    const k = [...rows[r]].indexOf(c);
    if (k >= 0) return [r + 1, k + 1];
  }
  return null;
}

/**
 * Encode a message. Returns { words: [[{ char, sym }]], unsupported, script, rtl }.
 * sym: Morse ".-" string; Braille array of cells (a digit run starts with the
 * number sign); tap [row, column].
 * script: "he", "en" or "es"; left out, Hebrew letters make it Hebrew, and Ñ
 * or ¿ ¡ make it Spanish.
 */
export function encode(message, code, script) {
  const text = message.trim();
  if (HEBREW.test(text)) script = "he";
  else if (script !== "en" && script !== "es") script = /[ñ¿¡]/i.test(text) ? "es" : "en";
  const unsupported = new Set();
  const words = [];
  let br = false; // an Enter before a word that turned out empty still breaks the row
  for (const { text: raw, br: newRow } of messageWords(text)) {
    br ||= newRow;
    const word = [];
    let inNumber = false;
    for (const ch of prepare(raw, script, code)) {
      if (!/[\p{L}\p{N}]/u.test(ch)) continue; // punctuation is left out
      let sym = null;
      if (code === "morse") sym = MORSE[ch] || null;
      else if (code === "braille") {
        if (DIGIT_CELLS[ch]) {
          sym = inNumber ? [DIGIT_CELLS[ch]] : [NUMBER_SIGN, DIGIT_CELLS[ch]];
          inNumber = true;
        } else {
          inNumber = false;
          sym = BRAILLE[ch] ? [BRAILLE[ch]] : null;
        }
      } else if (code === "semaphore") {
        if (SEMAPHORE_DIGITS[ch]) {
          const d = SEMAPHORE[SEMAPHORE_DIGITS[ch]];
          sym = inNumber ? [d] : [SEMAPHORE_NUMBER, d];
          inNumber = true;
        } else {
          inNumber = false;
          const l = HEBREW.test(ch) ? BY_ORDER(ch, "he") : BY_ORDER(ch, "en");
          sym = l ? [SEMAPHORE[l]] : null;
        }
      } else if (code === "flags" || code === "pigpen") {
        sym = (HEBREW.test(ch) ? BY_ORDER(ch, "he") : BY_ORDER(ch, "en")) || null;
      } else if (code === "binary") sym = binaryOf(ch, script);
      else if (code === "tap") sym = tapOf(ch, script);
      if (!sym) {
        unsupported.add(ch);
        continue;
      }
      word.push({ char: ch, sym });
    }
    if (word.length) {
      words.push(markRow(word, br && words.length > 0));
      br = false;
    }
  }
  return { words, unsupported: [...unsupported], script, rtl: script === "he" };
}

/** The key's rows for a code and script: [{ char, sym }]. */
export function keyTable(code, script) {
  let letters = script === "he" ? [..."אבגדהוזחטיכלמנסעפצקרשת"] : [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
  // Spanish: Ñ in Morse, and the accented letters too in Braille.
  if (script === "es" && SPANISH_KEEP[code]) letters = [..."ABCDEFGHIJKLMNÑOPQRSTUVWXYZ", ...SPANISH_KEEP[code].replace("Ñ", "")];
  if (code === "tap") return letters.map((ch) => ({ char: ch, sym: tapOf(ch, script) }));
  const digits = [..."1234567890"];
  if (code === "flags" || code === "pigpen") return letters.map((ch) => ({ char: ch, sym: BY_ORDER(ch, script) }));
  if (code === "binary") return (script === "he" ? letters : [...letters, ...digits]).map((ch) => ({ char: ch, sym: binaryOf(ch, script) }));
  if (code === "semaphore")
    return [
      ...letters.map((ch) => ({ char: ch, sym: [SEMAPHORE[BY_ORDER(ch, script)]] })),
      ...digits.map((ch) => ({ char: ch, sym: [SEMAPHORE_NUMBER, SEMAPHORE[SEMAPHORE_DIGITS[ch]]] })),
    ];
  if (code === "morse") return [...letters, ...digits].map((ch) => ({ char: ch, sym: MORSE[ch] }));
  return [
    ...letters.map((ch) => ({ char: ch, sym: [BRAILLE[ch]] })),
    ...digits.map((ch) => ({ char: ch, sym: [NUMBER_SIGN, DIGIT_CELLS[ch]] })),
  ];
}

// ---------------------------------------------------------------------------
// Layout: how many lines a coded message takes, to fit it to the page.
// Sizes are in units of u (the symbol size), as CodeSymbol draws them.

export const LAYOUT = {
  morse: { letterGap: 2.6, symH: 1 },
  tap: { letterGap: 2.6, symH: 2.9 },
  braille: { letterGap: 1.6, symH: 4 },
  semaphore: { letterGap: 1.2, symH: 4 },
  flags: { letterGap: 1, symH: 2.4 },
  binary: { letterGap: 2.6, symH: 1 },
  pigpen: { letterGap: 1.2, symH: 2.4 },
};
export const WORD_GAP = 4.5;
export const ROW_GAP = 3;
export const WRITE_H = 3;

/** Width of one letter's symbol, in u. */
export function symbolWidth(code, sym) {
  if (code === "morse") return [...sym].reduce((s, m) => s + (m === "." ? 1 : 3), 0) + sym.length - 1;
  if (code === "tap") return (Math.max(sym[0], sym[1]) - 1) * 1.5 + 1;
  if (code === "semaphore") return sym.length * 4 + (sym.length - 1);
  if (code === "flags") return 3.6;
  if (code === "pigpen") return 2.4;
  if (code === "binary") return sym.length * 1.25 - 0.25;
  return sym.length * 2.5 + (sym.length - 1) * 1.3;
}

/**
 * Lines the message wraps to in a width of `width` u. Words wrap as wholes;
 * a word wider than the line breaks between letters and takes its own lines.
 */
export function countLines(words, code, width, { writeLines = true, wordMark = false } = {}) {
  const gap = LAYOUT[code].letterGap;
  const letterW = (l) => Math.max(symbolWidth(code, l.sym), writeLines ? WRITE_H : 0);
  let lines = 1;
  let x = 0;
  words.forEach((word, i) => {
    // An Enter in the message: a new row.
    if (word.br && x > 0) {
      lines++;
      x = 0;
    }
    const mark = wordMark && i < words.length - 1 && !words[i + 1].br ? 2 + gap : 0;
    const ww = word.reduce((s, l) => s + letterW(l), 0) + (word.length - 1) * gap + mark;
    if (ww <= width) {
      if (x > 0 && x + WORD_GAP + ww > width) {
        lines++;
        x = 0;
      }
      x += (x > 0 ? WORD_GAP : 0) + ww;
      return;
    }
    // A word wider than the line: it starts a new line and fills lines letter by letter.
    if (x > 0) lines++;
    x = 0;
    for (const l of word) {
      const w = letterW(l);
      if (x > 0 && x + gap + w > width) {
        lines++;
        x = 0;
      }
      x += (x > 0 ? gap : 0) + w;
    }
    lines++;
    x = 0;
  });
  return x === 0 && lines > 1 ? lines - 1 : lines;
}

/** Height of one line of symbols, in u. */
export function lineHeight(code, writeLines) {
  return LAYOUT[code].symH + (writeLines ? WRITE_H : 0) + ROW_GAP;
}
