import { describe, expect, it } from "vitest";
import { answerLetters, base, parseEntries, planCrossword } from "./crossword.js";

const EN = `CAMEL - Ship of the desert
OASIS - Green spot with water
DUNE - Hill of sand
SCORPION - Creature with a stinging tail
ACACIA - Thorny desert tree
CANYON - Deep valley cut by a river
COMPASS - Shows which way is north
WADI - Dry riverbed
LIZARD - Reptile basking on rocks`;

const HE = `גמל - ספינת המדבר
דיונה - גבעת חול
נחש - זוחל בלי רגליים
שיטה - עץ מדבר קוצני
מכתש - בור ענק בנגב
מצפן - מראה איפה הצפון
ואדי - אפיק יבש
לטאה - זוחל קטן`;

/** Every run of two or more letters across or down, as text. */
function runs(grid) {
  const out = [];
  const read = (cells) => {
    let cur = "";
    for (const ch of [...cells, null]) {
      if (ch) cur += ch;
      else {
        if (cur.length > 1) out.push(cur);
        cur = "";
      }
    }
  };
  grid.forEach((row) => read(row));
  grid[0].forEach((_, c) => read(grid.map((row) => row[c])));
  return out;
}

describe("parseEntries", () => {
  it("splits answers from clues with a dash, colon or tab", () => {
    expect(parseEntries("Camel - ship\nDune: hill\nWadi\triver bed\nx - too short")).toEqual([
      { answer: "Camel", letters: [..."CAMEL"], clue: "ship" },
      { answer: "Dune", letters: [..."DUNE"], clue: "hill" },
      { answer: "Wadi", letters: [..."WADI"], clue: "river bed" },
    ]);
  });
});

describe("planCrossword", () => {
  for (const [name, text, secret] of [["English", EN, "SAND"], ["Hebrew", HE, "מים"]]) {
    it(`builds a valid ${name} crossword: only the answers are words in the grid`, () => {
      const entries = parseEntries(text);
      const plan = planCrossword({ entries, secret, seed: 3 });
      expect(plan.problems.filter((p) => p.level === "error")).toEqual([]);
      const answers = new Set(entries.map((e) => e.letters.map(base).join("")));
      for (const run of runs(plan.grid)) expect(answers.has([...run].map(base).join(""))).toBe(true);
      // Each placed word reads correctly from its start.
      for (const w of plan.words) {
        const [dr, dc] = w.dir === "across" ? [0, 1] : [1, 0];
        const got = Array.from({ length: w.length }, (_, i) => base(plan.grid[w.r + dr * i][w.c + dc * i])).join("");
        expect(got).toBe(answerLetters(w.answer).map(base).join(""));
      }
      expect(plan.words.length + plan.left.length).toBe(entries.length);
    });
  }

  it("marks cells that spell the secret in order", () => {
    const plan = planCrossword({ entries: parseEntries(EN), secret: "sand", seed: 1 });
    const spelled = [...plan.marks].sort((a, b) => a.index - b.index).map((m) => plan.grid[m.r][m.c]).join("");
    expect(spelled).toBe("SAND");
    expect(new Set(plan.marks.map((m) => `${m.r},${m.c}`)).size).toBe(4);
  });

  it("numbers word starts in reading order", () => {
    const plan = planCrossword({ entries: parseEntries(EN), seed: 2 });
    const starts = [...new Map(plan.words.map((w) => [w.number, w])).values()];
    const order = [...starts].sort((a, b) => a.r - b.r || a.c - b.c).map((w) => w.number);
    expect(order).toEqual(starts.map((w) => w.number).sort((a, b) => a - b));
  });

  it("reports a secret letter the grid doesn't have, and too few words", () => {
    expect(planCrossword({ entries: parseEntries(EN), secret: "XQ" }).problems.some((p) => p.code === "cw-secret-missing")).toBe(true);
    expect(planCrossword({ entries: parseEntries("camel - x") }).problems[0].code).toBe("cw-few-words");
  });
});

describe("Spanish", () => {
  it("drops accents and keeps Ñ, as Spanish crosswords do", () => {
    expect(answerLetters("Cañón").join("")).toBe("CAÑON");
    expect(answerLetters("brújula").join("")).toBe("BRUJULA");
  });

  it("builds the Spanish sample with every word, its secret word and Spanish labels", async () => {
    const { CROSSWORD_DEFAULTS } = await import("./crossword.js");
    const { entries, secret } = CROSSWORD_DEFAULTS.es;
    for (const seed of [1, 2, 3]) {
      const plan = planCrossword({ entries: parseEntries(entries), secret, seed, ui: "es" });
      expect(plan.problems).toEqual([]);
      expect(plan.left).toEqual([]);
      expect(plan.lang).toBe("es");
      expect(plan.rtl).toBe(false);
      expect(plan.marks).toHaveLength(5);
    }
  });
});
