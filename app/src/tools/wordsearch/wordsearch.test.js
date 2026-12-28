import { describe, expect, it } from "vitest";
import { countOccurrences, directionsFor, normalize, planWordSearch, readingOrder } from "./wordsearch.js";

const leftover = (plan) => plan.freeCells.map(([r, c]) => plan.grid[r][c]).join("");

describe("normalize", () => {
  it("keeps letters and digits, capitalises Latin and drops niqqud", () => {
    expect(normalize("Desert-rose 7").join("")).toBe("DESERTROSE7");
    expect(normalize("שָׁלוֹם").join("")).toBe("שלום");
  });
});

describe("planWordSearch", () => {
  const words = "CAMEL\nDUNE\nOASIS\nSAND\nCANYON\nWADI\nACACIA";

  it("leaves exactly the message's letters, in reading order", () => {
    const plan = planWordSearch({ words, message: "Look under the rock", seed: 2 });
    expect(plan.problems).toEqual([]);
    expect(leftover(plan)).toBe("LOOKUNDERTHEROCK");
    expect(plan.grid.flat().every(Boolean)).toBe(true);
  });

  it("hides every word exactly once, along a straight line", () => {
    const plan = planWordSearch({ words, message: "Look under the rock", seed: 5 });
    for (const p of plan.placements) {
      expect(p.cells.map(([r, c]) => plan.grid[r][c]).join("")).toBe(p.word);
      expect(countOccurrences(plan.grid, [...p.word])).toBe(1);
    }
    expect(plan.placements).toHaveLength(7);
  });

  it("reads Hebrew leftovers right to left and keeps words in Hebrew directions", () => {
    const plan = planWordSearch({ words: "גמל\nדיונה\nנווה\nחול\nמכתש\nשיטה", message: "מתחת לסלע", level: "easy", seed: 3 });
    expect(plan.rtl).toBe(true);
    expect(leftover(plan)).toBe("מתחתלסלע");
    const allowed = directionsFor("easy", true).map((d) => d.join());
    for (const p of plan.placements) {
      const [[r0, c0], [r1, c1]] = p.cells;
      expect(allowed).toContain([r1 - r0, c1 - c0].join());
    }
  });

  it("fills with random letters when there is no message", () => {
    const plan = planWordSearch({ words, message: "", seed: 1 });
    expect(plan.problems).toEqual([]);
    expect(plan.grid.flat().every(Boolean)).toBe(true);
  });

  it("reports missing words, duplicates and a grid that is too small", () => {
    expect(planWordSearch({ words: "" }).problems[0].code).toBe("ws-no-words");
    expect(planWordSearch({ words: "dune\nDune" }).problems[0].code).toBe("ws-duplicate");
    expect(planWordSearch({ words, message: "hello", rows: 4, cols: 4 }).problems[0].code).toBe("ws-no-fit-fixed");
  });
});

describe("readingOrder", () => {
  it("runs right to left for Hebrew", () => {
    expect(readingOrder(2, 2, true)).toEqual([[0, 1], [0, 0], [1, 1], [1, 0]]);
  });
});

describe("Spanish", () => {
  it("drops accents and keeps Ñ", () => {
    expect(normalize("Escorpión").join("")).toBe("ESCORPION");
    expect(normalize("Niño").join("")).toBe("NIÑO");
  });

  it("hides the Spanish sample and leaves its message", async () => {
    const { WORDSEARCH_DEFAULTS } = await import("./wordsearch.js");
    for (const level of ["easy", "medium", "hard"]) {
      const plan = planWordSearch({ ...WORDSEARCH_DEFAULTS.es, level, seed: 1, ui: "es" });
      expect(plan.problems).toEqual([]);
      expect(plan.lang).toBe("es");
      expect(leftover(plan)).toBe("ELCODIGOESSIETE");
    }
  });

  it("fills free cells from the Spanish alphabet, Ñ included", () => {
    const letters = new Set();
    for (let seed = 1; seed <= 30; seed++) {
      const plan = planWordSearch({ words: "CASA\nPERRO\nGATO\nMESA\nSILLA", seed, ui: "es" });
      expect(plan.problems).toEqual([]);
      plan.freeCells.forEach(([r, c]) => letters.add(plan.grid[r][c]));
    }
    expect(letters.has("Ñ")).toBe(true);
    const en = new Set();
    for (let seed = 1; seed <= 30; seed++) {
      const plan = planWordSearch({ words: "HOUSE\nTABLE\nCHAIR\nDOOR\nLAMP", seed });
      expect(plan.problems).toEqual([]);
      plan.freeCells.forEach(([r, c]) => en.add(plan.grid[r][c]));
    }
    expect(en.has("Ñ")).toBe(false);
  });
});
