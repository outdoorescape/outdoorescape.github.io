import { describe, expect, it } from "vitest";
import { BRAILLE, brailleDots, countLines, encode, keyTable, MORSE, NUMBER_SIGN, symbolWidth, TAP } from "./codes.js";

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
