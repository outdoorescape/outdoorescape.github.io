import { describe, expect, it } from "vitest";
import { wordsearchCard } from "./phone.js";
import { planWordSearch, WORDSEARCH_DEFAULTS } from "./wordsearch.js";

const en = { ...WORDSEARCH_DEFAULTS.en, seed: 1 };
const he = { ...WORDSEARCH_DEFAULTS.he, seed: 1 };

describe("word search phone card", () => {
  it("has the letter grid to mark, the instructions and the word list", () => {
    const card = wordsearchCard(en, "he");
    const plan = planWordSearch({ words: en.words, message: en.message, seed: 1 });
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Word search");
    expect(card.b[1]).toEqual({ g: plan.grid, tap: "mark", ltr: 1 });
    expect(card.b[2].p).toContain("letters that are left");
    expect(card.b[3].l).toEqual([...plan.words].sort());
  });

  it("follows the settings: level, size and no instructions", () => {
    const hard = planWordSearch({ words: en.words, message: en.message, level: "hard", seed: 1 });
    const card = wordsearchCard({ ...en, level: "hard", instructions: false }, "en");
    expect(card.b.find((b) => b.g).g).toEqual(hard.grid);
    expect(card.b.some((b) => b.p)).toBe(false);
    const plain = wordsearchCard({ ...en, message: "" }, "en");
    expect(plain.b[2].p).toBe("Find every word in the list. They can run along rows, columns or diagonals.");
  });

  it("reads right to left in Hebrew, its grid kept as printed", () => {
    const card = wordsearchCard(he, "en");
    const plan = planWordSearch({ words: he.words, message: he.message, seed: 1 });
    expect(card.d).toBe("rtl");
    expect(card.b[0].h).toBe("תפזורת");
    expect(card.b[1].g).toEqual(plan.grid);
    expect(card.b[1].ltr).toBe(1);
  });

  it("starts from the defaults in the card's language", () => {
    expect(wordsearchCard({}, "en")).toEqual(wordsearchCard({ seed: 1 }, "en"));
    expect(wordsearchCard({}, "he").d).toBe("rtl");
  });

  it("never holds the message as text", () => {
    for (const s of [en, he]) {
      const json = JSON.stringify(wordsearchCard(s, "en"));
      expect(json).not.toContain(s.message);
      expect(json.toLowerCase()).not.toContain("seven");
      expect(json).not.toContain("שבע");
    }
  });

  it("is null when the settings have errors", () => {
    expect(wordsearchCard({ words: "" }, "en")).toBeNull();
    expect(wordsearchCard({ ...en, words: "CAMEL\nCAMEL" }, "en")).toBeNull();
    expect(wordsearchCard({ ...en, rows: 3, cols: 3 }, "en")).toBeNull();
  });
});

describe("Spanish word search phone card", () => {
  it("starts from the Spanish sample with Spanish labels", () => {
    const card = wordsearchCard({}, "es");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Sopa de letras");
    expect(card.b.find((b) => b.l).l).toContain("ESCORPIÓN");
    expect(card.b.find((b) => b.p).p).toMatch(/^Encontrad/);
  });
});
