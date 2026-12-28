import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bookCard } from "./phone.js";
import { SAMPLES } from "./defaults.js";

const clueRows = (card) => card.b.filter((b) => b.q).at(-1).q;

describe("book cipher phone card", () => {
  it("counted by paragraph: the text by paragraphs, then the clues with boxes", () => {
    const card = bookCard({ ...SAMPLES.en, source: "print", unit: "letters", refBy: "paragraph", bookTitle: "The well", seed: 2 }, "en");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("The well");
    const text = card.b[1].q;
    expect(text).toHaveLength(4);
    expect(text[0].x.startsWith("The caravan reached")).toBe(true);
    expect(card.b.some((b) => b.p === "paragraph – word – letter")).toBe(true);
    const rows = clueRows(card);
    expect(rows.map((r) => r.f)).toEqual([[3], [4], [5], [3], [3]]); // the well keeps the key
    for (const r of rows) expect(r.x).toMatch(/^\d+-\d+-\d+( {3}\d+-\d+-\d+)*$/);
    expect(JSON.stringify(card)).not.toContain(SAMPLES.en.message);
  });

  it("points into paragraphs exactly as the printed clue sheet does", () => {
    const card = bookCard({ ...SAMPLES.en, source: "print", unit: "words", refBy: "paragraph", seed: 1 }, "en");
    const text = card.b[0].q;
    for (const [i, r] of clueRows(card).entries()) {
      const [p, w] = r.x.split("-").map(Number);
      const word = text[p - 1].x.split(" ").filter((x) => /\p{L}/u.test(x))[w - 1];
      expect(word.toLowerCase().replace(/\W/g, "")).toBe(SAMPLES.en.message.split(" ")[i]);
    }
  });

  it("with a real book: only the clues, page–line–word, in Hebrew", () => {
    const entries = [
      { number: "12", text: "מפתח קטן היה מתחת\nלעץ השיטה הגדול" },
      { number: "13", text: "ליד הבאר הישנה" },
    ];
    const card = bookCard({ source: "book", bookEntries: entries, message: "מפתח מתחת לעץ", unit: "words", bookTitle: "המדבר", text: "" }, "he");
    expect(card.d).toBe("rtl");
    expect(card.b[0].h).toBe("רמזים");
    expect(card.b[1].p).toBe("מתוך הספר: המדבר");
    expect(card.b[2].p).toBe("עמוד – שורה – מילה");
    expect(clueRows(card)).toEqual([
      { n: 1, x: "12-1-1", f: [4] },
      { n: 2, x: "12-1-4", f: [4] },
      { n: 3, x: "12-2-1", f: [3] },
    ]);
    expect(JSON.stringify(card)).not.toMatch(/מפתח|מתחת|לעץ/);
  });

  it("makes no card without the printed font to measure lines with, or when the message can't be found", () => {
    expect(bookCard({ ...SAMPLES.he, source: "print", refBy: "line" }, "he")).toBeNull(); // no browser here
    expect(bookCard({ ...SAMPLES.en, refBy: "paragraph", message: "zebra crossing" }, "en")).toBeNull();
    expect(bookCard({ source: "book", bookEntries: [{ number: "", text: "" }], message: "x" }, "he")).toBeNull();
  });
});

describe("book cipher phone card, counted by line", () => {
  // A stand-in for the printed font's widths: half a font size a character.
  const measure = (text) => text.length * 0.5;
  const word = (x) => x.toLowerCase().replace(/[^\p{L}]/gu, "");

  for (const [lang, paper, unit] of [["en", "A5", "words"], ["he", "A6", "words"], ["es", "A6", "letters"]]) {
    it(`shows the printed pages' lines, and the clues point into them (${lang}, ${paper}, ${unit})`, () => {
      const s = { ...SAMPLES[lang], source: "print", refBy: "line", unit, paper, seed: 3 };
      const card = bookCard(s, lang, { measure });
      expect(card.d).toBe(lang === "he" ? "rtl" : "ltr");
      // Pages as printed: [page][line] -> its words.
      const pages = [];
      let page = null;
      for (const b of card.b) {
        if (b.hr) break;
        if (b.h && /\d/.test(b.h)) pages.push((page = []));
        else if (b.q) {
          if (!page) pages.push((page = []));
          page.push(...b.q.map((q) => q.x.split(" ").filter((x) => word(x))));
        }
      }
      expect(pages.length).toBeGreaterThan(0);
      const target = SAMPLES[lang].message.split(" ").map(word);
      let clueLetter = 0;
      for (const [i, r] of clueRows(card).entries()) {
        for (const [, ref] of r.x.split("   ").entries()) {
          const nums = ref.split("-").map(Number);
          if (nums.length < (unit === "letters" ? 4 : 3)) nums.unshift(1); // one page: no page number
          const [pg, ln, w, letter] = nums;
          const found = word(pages[pg - 1][ln - 1][w - 1]);
          if (unit === "words") expect(found).toBe(target[i]);
          else expect(found[letter - 1]).toBe(target.join("")[clueLetter++]);
        }
      }
      expect(JSON.stringify(card)).not.toContain(SAMPLES[lang].message);
    });
  }

  it("breaks the lines with the same layout as the printed page", () => {
    const vue = readFileSync(new URL("./BookTool.vue", import.meta.url), "utf8");
    expect(vue).toContain("printedLayout(paragraphs.value, input, measureAt100)");
    expect(vue).not.toContain("layoutText(");
  });
});

describe("Spanish book cipher phone card", () => {
  it("starts from the Spanish sample with Spanish labels", () => {
    const card = bookCard({ refBy: "paragraph", unit: "words" }, "es");
    expect(card.d).toBe("ltr");
    expect(card.b.some((b) => b.h === "Pistas")).toBe(true);
    expect(card.b.some((b) => b.p === "párrafo – palabra")).toBe(true);
    expect(card.b.filter((b) => b.q).at(-1).q).toHaveLength(5);
  });
});
