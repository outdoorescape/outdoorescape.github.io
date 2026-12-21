import { describe, expect, it } from "vitest";
import { applyFinals, cipherTable, countRows, decodeText, decodeWords, encodeMessage, encodeText, fitCells, gematria, planCiphers } from "./ciphers.js";

const pairs = (method, script, shift) => Object.fromEntries(cipherTable(method, script, shift).map((r) => [r.plain, r.code]));

describe("Atbash", () => {
  it("pairs the alphabet with itself reversed", () => {
    const he = pairs("atbash", "he");
    expect([he["א"], he["ב"], he["ת"], he["כ"]]).toEqual(["ת", "ש", "א", "ל"]);
    const en = pairs("atbash", "en");
    expect([en.A, en.Z, en.M]).toEqual(["Z", "A", "N"]);
  });

  it("round-trips both languages, final letters included", () => {
    expect(encodeText("Hello, World!", "atbash")).toBe("SVOOL, DLIOW!");
    expect(decodeText("SVOOL, DLIOW!", "atbash")).toBe("HELLO, WORLD!");
    const c = encodeText("שלום עולם", "atbash");
    expect(c).toBe("בכפי זפכי");
    expect(decodeText(c, "atbash", 0, "he")).toBe("שלום עולם");
  });
});

describe("Albam", () => {
  it("pairs the first half of the alphabet with the second", () => {
    const he = pairs("albam", "he");
    expect([he["א"], he["ב"], he["י"], he["כ"], he["ל"], he["ת"]]).toEqual(["ל", "מ", "ש", "ת", "א", "כ"]);
    expect(pairs("albam", "en").A).toBe("N");
  });

  it("is its own inverse", () => {
    for (const text of ["המפתח מתחת לסלע!", "Look under the rock."]) {
      expect(decodeText(encodeText(text, "albam"), "albam", 0, encodeMessage(text, "albam").script)).toBe(
        text === "Look under the rock." ? text.toUpperCase() : text,
      );
    }
  });
});

describe("Caesar", () => {
  it("shifts and wraps around", () => {
    expect(encodeText("XYZ abc", "caesar", 3)).toBe("ABC DEF");
    expect(encodeText("ת", "caesar", 1)).toBe("א");
    expect(encodeText("A", "caesar", -1)).toBe("Z");
  });

  it("round-trips both languages", () => {
    expect(decodeText(encodeText("Meet at noon", "caesar", 7), "caesar", 7)).toBe("MEET AT NOON");
    const he = encodeText("חפשו מתחת לעץ", "caesar", 5);
    expect(decodeText(he, "caesar", 5, "he")).toBe("חפשו מתחת לעץ");
  });
});

describe("final letters", () => {
  it("normalises finals for the cipher and restores them at word ends", () => {
    const enc = encodeMessage("ארץ", "numbers");
    expect(enc.words[0].map((it) => it.code)).toEqual(["1", "20", "18"]);
    expect(applyFinals("מימ כנפ")).toBe("מים כנף");
    expect(applyFinals("מכנס")).toBe("מכנס");
  });
});

describe("numbers and gematria", () => {
  it("gives letter positions", () => {
    expect(encodeMessage("Abz", "numbers").words[0].map((it) => it.code)).toEqual(["1", "2", "26"]);
    expect(encodeMessage("את", "numbers").words[0].map((it) => it.code)).toEqual(["1", "22"]);
  });

  it("has the standard gematria values", () => {
    expect(gematria("שלום")).toBe(376);
    expect(gematria("חי")).toBe(18);
    expect(gematria("אמת")).toBe(441);
    expect(gematria("ך")).toBe(20);
    const plan = planCiphers({ message: "שלום חי", method: "gematria" });
    expect(plan.wordSums).toEqual([376, 18]);
    expect(plan.total).toBe(394);
    expect(plan.decoded).toBe("שלום חי");
  });

  it("decodes numbers back to the message", () => {
    const plan = planCiphers({ message: "Box 13, row B", method: "numbers" });
    expect(plan.decoded).toBe("BOX 13, ROW B");
  });
});

describe("pass-through", () => {
  it("keeps punctuation and digits, and reports foreign letters", () => {
    const plan = planCiphers({ message: "קוד: 7-3! (x)", method: "atbash" });
    const passed = plan.words.flat().filter((it) => !it.letter).map((it) => it.code).join("");
    expect(passed).toBe(":7-3!(x)");
    expect(plan.problems.map((p) => p.code)).toContain("cc-unsupported");
    expect(decodeWords(plan.words, plan.table)).toBe("קוד: 7-3! (x)");
  });

  it("reports an empty message", () => {
    expect(planCiphers({ message: " " }).problems[0].code).toBe("no-message");
    expect(planCiphers({ message: "123" }).problems[0].code).toBe("cc-no-letters");
  });
});

describe("fitCells", () => {
  it("keeps the largest size when the message fits, and shrinks a long one", () => {
    const short = planCiphers({ message: "Hi there", method: "atbash" });
    expect(fitCells({ words: short.words, cellW: 1.25, width: 166, height: 200, maxPt: 30 })).toBe(30);
    const long = planCiphers({ message: "the quick brown fox jumps over the lazy dog ".repeat(8), method: "atbash" });
    const pt = fitCells({ words: long.words, cellW: 1.25, width: 166, height: 200, maxPt: 30 });
    expect(pt).toBeLessThan(30);
    const em = pt * 0.3528;
    expect(countRows(long.words, 1.25, 166 / em) * 3.5 * em - 0.75 * em).toBeLessThanOrEqual(200);
  });

  it("shrinks a little rather than break a word", () => {
    const plan = planCiphers({ message: "abcdefghijklmn", method: "numbers" });
    const pt = fitCells({ words: plan.words, cellW: 1.69, width: 166, height: 200, maxPt: 30 });
    expect(countRows(plan.words, 1.69, 166 / (pt * 0.3528))).toBe(1);
  });

  it("keeps the message's rows in the cells and in the answer", () => {
    const enc = encodeMessage("שלום\nעולם", "atbash");
    expect(enc.words.map((w) => !!w.br)).toEqual([false, true]);
    expect(decodeWords(enc.words, enc.table)).toBe("שלום\nעולם");
    const wide = 1000;
    expect(countRows(encodeMessage("שלום עולם", "atbash").words, 2, wide)).toBe(1);
    expect(countRows(enc.words, 2, wide)).toBe(2);
  });
});
