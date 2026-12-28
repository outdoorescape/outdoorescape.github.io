import { describe, expect, it } from "vitest";
import { crosswordCard } from "./phone.js";
import { CROSSWORD_DEFAULTS, parseEntries, planCrossword } from "./crossword.js";

const en = { ...CROSSWORD_DEFAULTS.en, seed: 1 };
const he = { ...CROSSWORD_DEFAULTS.he, seed: 1 };
const planOf = (s) => planCrossword({ entries: parseEntries(s.entries), secret: s.secret, seed: s.seed });

describe("crossword phone card", () => {
  it("has the grid with numbered boxes, both clue lists and the secret's boxes", () => {
    const card = crosswordCard(en, "he");
    const plan = planOf(en);
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Crossword");
    const { g } = card.b.find((b) => b.g);
    expect(g).toHaveLength(plan.rows);
    g.forEach((row, r) => row.forEach((v, c) => expect(v === null).toBe(plan.grid[r][c] === null)));
    for (const w of plan.words) expect(g[w.r][w.c]).toMatch(new RegExp(`^\\?${w.number}(\\*\\d+)?$`));
    const qs = card.b.filter((b) => b.q).flatMap((b) => b.q);
    expect(qs).toHaveLength(plan.words.length);
    expect(qs.map((q) => q.x)).toContain("Ship of the desert (5)");
    expect(card.b.find((b) => b.h === "Across")).toBeTruthy();
    expect(card.b.find((b) => b.p)?.p).toContain("shaded");
    expect(card.b.at(-1)).toEqual({ fill: "Secret word:", f: [4] });
  });

  it("shades the marked squares, numbered by their place in the secret word", () => {
    const plan = planOf(en);
    const card = crosswordCard(en, "en");
    const g = card.b.find((b) => b.g).g;
    plan.marks.forEach((m) => expect(g[m.r][m.c]).toMatch(new RegExp(`^\\?\\d*\\*${m.index}$`)));
    expect(g.flat().filter((v) => v?.includes("*"))).toHaveLength(plan.marks.length);
    expect(card.b.some((b) => b.l)).toBe(false);
  });

  it("follows the settings: no letter counts, no secret boxes, a title", () => {
    const card = crosswordCard({ ...en, letterCounts: false, secretBoxes: false, title: "Desert words" }, "en");
    expect(card.b[0].h).toBe("Desert words");
    expect(card.b.find((b) => b.q).q.every((q) => !/\(\d+\)$/.test(q.x))).toBe(true);
    expect(card.b.some((b) => b.fill)).toBe(false);
  });

  it("reads right to left in Hebrew", () => {
    const card = crosswordCard(he, "en");
    expect(card.d).toBe("rtl");
    expect(card.b[0].h).toBe("תשבץ");
    expect(card.b.find((b) => b.h === "מאוזן")).toBeTruthy();
    expect(card.b.at(-1).fill).toBe("המילה הסודית:");
  });

  it("starts from the defaults in the card's language", () => {
    expect(crosswordCard({}, "en")).toEqual(crosswordCard({ seed: 1 }, "en"));
    expect(crosswordCard({}, "he").d).toBe("rtl");
  });

  it("never holds an answer or the secret", () => {
    for (const s of [en, he]) {
      const json = JSON.stringify(crosswordCard(s, "en"));
      for (const e of parseEntries(s.entries)) expect(json).not.toContain(e.answer);
      expect(json).not.toContain(s.secret);
      // No letter in the grid: only boxes and gaps.
      crosswordCard(s, "en").b.find((b) => b.g).g.flat().forEach((v) => expect(v === null || /^\?\d*(\*\d+)?$/.test(v)).toBe(true));
    }
  });

  it("is null when the settings have errors", () => {
    expect(crosswordCard({ ...en, entries: "CAMEL - Ship of the desert" }, "en")).toBeNull();
    expect(crosswordCard({ ...en, secret: "QQQ" }, "en")).toBeNull();
    expect(crosswordCard({ entries: "" }, "en")).toBeNull();
  });
});

describe("Spanish crossword phone card", () => {
  it("speaks Spanish for the Spanish sample", () => {
    const card = crosswordCard({ ...CROSSWORD_DEFAULTS.es, seed: 1 }, "es");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Crucigrama");
    expect(card.b.find((b) => b.h === "Horizontales")).toBeTruthy();
    expect(card.b.at(-1)).toEqual({ fill: "Palabra secreta:", f: [5] });
  });

  it("starts from the Spanish sample in a Spanish game", () => {
    const card = crosswordCard({}, "es");
    expect(card.b.flatMap((b) => b.q || []).map((q) => q.x)).toContain("El barco del desierto (7)");
  });
});
