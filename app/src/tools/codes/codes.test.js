import { describe, expect, it } from "vitest";
import { BRAILLE, brailleDots, countLines, encode, FLAGS, keyTable, MORSE, NUMBER_SIGN, pigpenOf, SEMAPHORE, SEMAPHORE_NUMBER, symbolWidth, TAP } from "./codes.js";

describe("tables", () => {
  it("has a Morse code and a Braille cell for every letter of both alphabets", () => {
    for (const ch of [..."ABCDEFGHIJKLMNOPQRSTUVWXYZאבגדהוזחטיכלמנסעפצקרשת"]) {
      expect(MORSE[ch]).toMatch(/^[.-]+$/);
      expect(BRAILLE[ch]).toBeTruthy();
    }
  });

  it("keeps Latin Morse codes unique, and Hebrew ones too", () => {
    const latin = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"].map((c) => MORSE[c]);
    const hebrew = [..."אבגדהוזחטיכלמנסעפצקרשת"].map((c) => MORSE[c]);
    expect(new Set(latin).size).toBe(latin.length);
    expect(new Set(hebrew).size).toBe(hebrew.length);
  });

  it("keeps Braille cells unique within each alphabet", () => {
    const he = [..."אבגדהוזחטיכלמנסעפצקרשת"].map((c) => BRAILLE[c]);
    expect(new Set(he).size).toBe(22);
  });

  it("reads braille dots from the character", () => {
    expect(brailleDots("⠁")).toEqual([1]);
    expect(brailleDots(BRAILLE["ב"])).toEqual([1, 2, 3, 6]);
    expect(brailleDots(NUMBER_SIGN)).toEqual([3, 4, 5, 6]);
  });

  it("fits 22 Hebrew letters in the tap square", () => {
    expect(TAP.he.join("")).toHaveLength(22);
  });
});

describe("encode", () => {
  it("encodes Morse by words, dropping punctuation", () => {
    const { words, unsupported } = encode("SOS, now!", "morse");
    expect(words.map((w) => w.map((l) => l.sym).join(" "))).toEqual(["... --- ...", "-. --- .--"]);
    expect(unsupported).toEqual([]);
  });

  it("treats Hebrew final letters as regular ones", () => {
    const { words, rtl } = encode("שלום", "morse");
    expect(rtl).toBe(true);
    expect(words[0].map((l) => l.sym)).toEqual(["...", ".-..", ".", "--"]);
  });

  it("puts the number sign once before a run of digits in Braille", () => {
    const { words } = encode("A 472", "braille");
    expect(words[1].map((l) => l.sym)).toEqual([[NUMBER_SIGN, "⠙"], ["⠛"], ["⠃"]]);
  });

  it("taps K as C and reports what it can't encode", () => {
    expect(encode("KC", "tap").words[0].map((l) => l.sym)).toEqual([[1, 3], [1, 3]]);
    expect(encode("Room 7", "tap").unsupported).toEqual(["7"]);
    expect(encode("שת", "tap").words[0].map((l) => l.sym)).toEqual([[5, 1], [5, 2]]);
  });
});

describe("keyTable", () => {
  it("lists letters and digits for Morse and Braille, letters only for tap", () => {
    expect(keyTable("morse", "en")).toHaveLength(36);
    expect(keyTable("braille", "he")).toHaveLength(32);
    expect(keyTable("tap", "he")).toHaveLength(22);
  });
});

describe("countLines", () => {
  it("wraps whole words and breaks a word only when it is wider than the line", () => {
    const { words } = encode("EE EE EE", "morse"); // each word: 1 + 2.6 + ... = small
    const one = countLines(words, "morse", 1000, { writeLines: false });
    expect(one).toBe(1);
    const narrow = countLines(words, "morse", 7, { writeLines: false });
    expect(narrow).toBe(3);
    const long = encode("OOOOOOOO", "morse").words;
    expect(countLines(long, "morse", 30, { writeLines: false })).toBeGreaterThan(2);
  });

  it("measures symbols in units", () => {
    expect(symbolWidth("morse", ".-")).toBe(5);
    expect(symbolWidth("tap", [2, 3])).toBe(4);
    expect(symbolWidth("braille", ["⠼", "⠁"])).toBeCloseTo(6.3);
  });
});

describe("semaphore, signal flags, binary and pigpen", () => {
  it("gives every Latin letter its own semaphore sign, two different arms", () => {
    const signs = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((c) => SEMAPHORE[c]);
    for (const [a, b] of signs) {
      expect(a).not.toBe(b);
      expect(Math.max(a, b)).toBeLessThan(8);
    }
    expect(new Set(signs.map(String)).size).toBe(26);
    expect(signs.map(String)).not.toContain(String(SEMAPHORE_NUMBER));
  });

  it("writes numbers after the numeral sign in semaphore", () => {
    const { words } = encode("A10", "semaphore");
    expect(words[0].map((l) => l.sym)).toEqual([[SEMAPHORE.A], [SEMAPHORE_NUMBER, SEMAPHORE.A], [SEMAPHORE.K]]);
  });

  it("has a flag for every Latin letter, and gives Hebrew letters the flags in order", () => {
    for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") expect(FLAGS[c]).toBeTruthy();
    expect(encode("אבת", "flags").words[0].map((l) => l.sym)).toEqual(["A", "B", "V"]);
    expect(encode("Go 7", "flags").unsupported).toEqual(["7"]);
  });

  it("writes Latin in 8-bit ASCII and Hebrew by place in 5 bits", () => {
    expect(encode("A1", "binary").words[0].map((l) => l.sym)).toEqual(["01000001", "00110001"]);
    expect(encode("את", "binary").words[0].map((l) => l.sym)).toEqual(["00001", "10110"]);
    expect(encode("ב2", "binary").unsupported).toEqual(["2"]);
  });

  it("places pigpen letters in the grids and crosses", () => {
    expect(pigpenOf("A")).toEqual({ grid: true, cell: 0, dot: false });
    expect(pigpenOf("J")).toEqual({ grid: true, cell: 0, dot: true });
    expect(pigpenOf("S")).toEqual({ grid: false, cell: 0, dot: false });
    expect(pigpenOf("Z")).toEqual({ grid: false, cell: 3, dot: true });
    expect(encode("ת", "pigpen").words[0][0].sym).toBe("V");
  });

  it("builds a key for each code and script", () => {
    for (const code of ["semaphore", "flags", "binary", "pigpen"]) {
      for (const script of ["en", "he"]) {
        const rows = keyTable(code, script);
        expect(rows.length).toBeGreaterThanOrEqual(22);
        for (const r of rows) expect(r.sym).toBeTruthy();
        for (const r of rows) expect(symbolWidth(code, r.sym)).toBeGreaterThan(0);
      }
    }
  });

  it("starts a new row where the message has an Enter", () => {
    const { words } = encode("SOS\nOK go\n!!\nHI", "morse");
    expect(words.map((w) => !!w.br)).toEqual([false, true, false, true]); // "!!" is left out, its row break stays
    const width = 1000;
    expect(countLines(encode("SOS OK", "morse").words, "morse", width)).toBe(1);
    expect(countLines(encode("SOS\nOK", "morse").words, "morse", width)).toBe(2);
  });
});

describe("Spanish", () => {
  const syms = (r) => r.words.map((w) => w.map((l) => l.sym));
  const chars = (r) => r.words.map((w) => w.map((l) => l.char).join("")).join(" ");

  it("writes Ñ in Morse and drops the accents", () => {
    const r = encode("Año", "morse");
    expect(r.script).toBe("es");
    expect(r.rtl).toBe(false);
    expect(syms(r)[0]).toEqual([".-", "--.--", "---"]);
    expect(chars(encode("canción", "morse", "es"))).toBe("CANCION");
    expect(encode("canción", "morse", "es").unsupported).toEqual([]);
  });

  it("uses the Spanish Braille cells for accented letters and Ñ", () => {
    const r = encode("canción", "braille", "es");
    expect(syms(r)[0]).toEqual([["⠉"], ["⠁"], ["⠝"], ["⠉"], ["⠊"], ["⠬"], ["⠝"]]);
    expect(brailleDots(BRAILLE["Ñ"])).toEqual([1, 2, 4, 5, 6]);
    expect(brailleDots(BRAILLE["Á"])).toEqual([1, 2, 3, 5, 6]);
    const es = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZÁÉÍÓÚÜÑ"].map((c) => BRAILLE[c]);
    expect(new Set(es).size).toBe(es.length);
  });

  it("writes Ñ as N and drops accents in codes without them", () => {
    expect(chars(encode("Señal en el árbol", "pigpen", "es"))).toBe("SENAL EN EL ARBOL");
    expect(syms(encode("ñu", "tap", "es"))[0]).toEqual([[3, 3], [4, 5]]);
    expect(syms(encode("ñ", "binary", "es"))[0]).toEqual(["01001110"]);
    expect(encode("¿Dónde? ¡Aquí!", "semaphore", "es").unsupported).toEqual([]);
  });

  it("keeps English as it was when the script isn't Spanish", () => {
    expect(chars(encode("café", "braille"))).toBe("CAFE");
    expect(encode("café", "braille").script).toBe("en");
  });

  it("lists Ñ in the Morse key and the accented letters in the Braille key", () => {
    expect(keyTable("morse", "es")).toHaveLength(37);
    expect(keyTable("braille", "es").map((r) => r.char)).toEqual(expect.arrayContaining(["Ñ", "Á", "Ü"]));
    expect(keyTable("pigpen", "es")).toHaveLength(26);
    for (const code of ["morse", "braille", "tap", "semaphore", "flags", "binary", "pigpen"])
      for (const r of keyTable(code, "es")) expect(r.sym).toBeTruthy();
  });
});
