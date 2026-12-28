import { describe, expect, it } from "vitest";
import { bookPages, layoutText, letters, planBookCipher, tokenize } from "./book.js";

const opts = (lineWidth, linesPerPage = 100) => ({ measure: (t) => t.length, space: 1, lineWidth, linesPerPage });
const TEXT = "The old well stood by the road.\n\nUnder the stone - by the well - lay the key, and it is still there.";
const wordAt = (pages, [a, b, c]) => {
  const [pg, ln, wd] = c === undefined ? [1, a, b] : [a, b, c];
  return pages[pg - 1][ln - 1].words.find((w) => w.inLine === wd);
};

describe("letters", () => {
  it("keeps letters and digits, capitals, regular Hebrew forms", () => {
    expect(letters("Key,").join("")).toBe("KEY");
    expect(letters("שָׁלוֹם").join("")).toBe("שלומ");
  });
});

describe("layoutText", () => {
  it("breaks lines by width, starts paragraphs on a new line and skips dashes when counting", () => {
    const pages = layoutText(tokenize(TEXT), opts(20));
    const lines = pages[0];
    expect(lines.every((l) => l.words.reduce((s, w) => s + w.text.length, 0) + l.words.length - 1 <= 20)).toBe(true);
    expect(lines.find((l) => l.paragraph === 2).first).toBe(true);
    const dash = lines.flatMap((l) => l.words).find((w) => w.text === "-");
    expect(dash.inLine).toBe(0);
  });

  it("splits lines into pages", () => {
    expect(layoutText(tokenize(TEXT), opts(20, 2)).length).toBeGreaterThan(1);
  });
});

describe("planBookCipher", () => {
  it("points at the message's words (line–word on one page)", () => {
    const pages = layoutText(tokenize(TEXT), opts(20));
    const { clues, problems, onePage } = planBookCipher({ pages, message: "the key is there" });
    expect(problems).toEqual([]);
    expect(onePage).toBe(true);
    expect(clues.map((w) => letters(wordAt(pages, w[0].ref).text).join(""))).toEqual(["THE", "KEY", "IS", "THERE"]);
  });

  it("uses page–line–word across pages, and first letters", () => {
    const pages = layoutText(tokenize(TEXT), opts(20, 2));
    const { clues } = planBookCipher({ pages, message: "kit", unit: "first" });
    expect(clues[0].every((c) => c.ref.length === 3)).toBe(true);
    expect(clues[0].map((c) => letters(wordAt(pages, c.ref).text)[0]).join("")).toBe("KIT");
  });

  it("points at single letters with a fourth number", () => {
    const pages = layoutText(tokenize(TEXT), opts(20));
    const { clues } = planBookCipher({ pages, message: "dew", unit: "letters", seed: 3 });
    expect(clues[0].map((c) => letters(wordAt(pages, c.ref.slice(0, 2)).text)[c.ref[2] - 1]).join("")).toBe("DEW");
  });

  it("counts words by paragraph", () => {
    const pages = layoutText(tokenize(TEXT), opts(20));
    const { clues } = planBookCipher({ pages, message: "stone", refBy: "paragraph" });
    expect(clues[0][0].ref).toEqual([2, 3]);
  });

  it("reports words and letters that aren't in the text", () => {
    const pages = layoutText(tokenize(TEXT), opts(20));
    expect(planBookCipher({ pages, message: "the camel" }).problems[0]).toMatchObject({ code: "book-missing-words", items: "camel" });
    expect(planBookCipher({ pages, message: "zx", unit: "first" }).problems[0].code).toBe("book-missing-letters");
  });
});

describe("a real book", () => {
  it("keeps the book's own lines and page numbers", () => {
    const pages = bookPages([
      { number: 41, text: "The camels rested by the well,\n\nand the night was cold.\n" },
      { number: 42, text: "Under the stone lay a key." },
    ]);
    expect(pages[0]).toHaveLength(2);
    const { clues } = planBookCipher({ pages, message: "key night", pageNumbers: [41, 42] });
    expect(clues.map((w) => w[0].ref)).toEqual([[42, 1, 6], [41, 2, 3]]);
  });
});

describe("Spanish", () => {
  it("drops accents and keeps Ñ when matching", () => {
    expect(letters("Él,").join("")).toBe("EL");
    expect(letters("mañana").join("")).toBe("MAÑANA");
  });

  it("finds every word of the Spanish sample message in its text", async () => {
    const { SAMPLES } = await import("./defaults.js");
    const pages = layoutText(tokenize(SAMPLES.es.text), opts(50, 12));
    // (Like the English and Hebrew samples, it is meant for whole words; letters work too.)
    for (const unit of ["words", "letters"]) {
      for (const refBy of ["line", "paragraph"]) {
        const plan = planBookCipher({ pages, message: SAMPLES.es.message, unit, refBy, seed: 2 });
        expect(plan.problems).toEqual([]);
      }
    }
  });
});
