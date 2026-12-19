// Morse, Braille and tap code: tables and encoding.
// Hebrew Morse and Hebrew Braille follow the standard tables (Braille as in
// unpointed text: final forms share the regular letter's cell, and it reads
// left to right). Tap code has no Hebrew standard: the 22 letters fill a
// 5 × 5 square in order, printed on the key sheet.

export const MORSE = {
  A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..", J: ".---",
  K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-",
  U: "..-", V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..",
  0: "-----", 1: ".----", 2: "..---", 3: "...--", 4: "....-", 5: ".....", 6: "-....", 7: "--...", 8: "---..", 9: "----.",
  א: ".-", ב: "-...", ג: "--.", ד: "-..", ה: "---", ו: ".", ז: "--..", ח: "....", ט: "..-", י: "..",
  כ: "-.-", ל: ".-..", מ: "--", נ: "-.", ס: "-.-.", ע: ".---", פ: ".--.", צ: ".--", ק: "--.-", ר: ".-.",
  ש: "...", ת: "-",
};

// Braille cells as Unicode braille characters (U+2800 + dot bits).
export const BRAILLE = {
  A: "⠁", B: "⠃", C: "⠉", D: "⠙", E: "⠑", F: "⠋", G: "⠛", H: "⠓", I: "⠊", J: "⠚",
  K: "⠅", L: "⠇", M: "⠍", N: "⠝", O: "⠕", P: "⠏", Q: "⠟", R: "⠗", S: "⠎", T: "⠞",
  U: "⠥", V: "⠧", W: "⠺", X: "⠭", Y: "⠽", Z: "⠵",
  א: "⠁", ב: "⠧", ג: "⠛", ד: "⠙", ה: "⠓", ו: "⠺", ז: "⠵", ח: "⠭", ט: "⠞", י: "⠚",
  כ: "⠡", ל: "⠇", מ: "⠍", נ: "⠝", ס: "⠎", ע: "⠫", פ: "⠋", צ: "⠮", ק: "⠟", ר: "⠗",
  ש: "⠩", ת: "⠹",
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
};

const FINALS = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };
const HEBREW = /[\u05D0-\u05EA]/;

/** Capitals for Latin, regular forms for Hebrew finals, no niqqud. */
function prepare(text) {
  return [...text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleUpperCase("en")].map((ch) => FINALS[ch] || ch);
}

function tapOf(ch, script) {
  const c = script === "en" && ch === "K" ? "C" : ch;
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
 */
export function encode(message, code) {
  const text = message.trim();
  const script = HEBREW.test(text) ? "he" : "en";
  const unsupported = new Set();
  const words = [];
  for (const raw of text.split(/\s+/).filter(Boolean)) {
    const word = [];
    let inNumber = false;
    for (const ch of prepare(raw)) {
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
      } else if (code === "tap") sym = tapOf(ch, script);
      if (!sym) {
        unsupported.add(ch);
        continue;
      }
      word.push({ char: ch, sym });
    }
    if (word.length) words.push(word);
  }
  return { words, unsupported: [...unsupported], script, rtl: script === "he" };
}

/** The key's rows for a code and script: [{ char, sym }]. */
export function keyTable(code, script) {
  const letters = script === "he" ? [..."אבגדהוזחטיכלמנסעפצקרשת"] : [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
  if (code === "tap") return letters.map((ch) => ({ char: ch, sym: tapOf(ch, script) }));
  const digits = [..."1234567890"];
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
};
export const WORD_GAP = 4.5;
export const ROW_GAP = 3;
export const WRITE_H = 3;

/** Width of one letter's symbol, in u. */
export function symbolWidth(code, sym) {
  if (code === "morse") return [...sym].reduce((s, m) => s + (m === "." ? 1 : 3), 0) + sym.length - 1;
  if (code === "tap") return (Math.max(sym[0], sym[1]) - 1) * 1.5 + 1;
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
    const mark = wordMark && i < words.length - 1 ? 2 + gap : 0;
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
