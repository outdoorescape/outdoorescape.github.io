import { describe, expect, it } from "vitest";
import { numberPuzzleCard } from "./phone.js";
import { planNumberPuzzle } from "./sudoku.js";

const en = { size: 6, level: "medium", codeLength: 4, code: "", seed: 1 };
const gridOf = (card) => card.b.find((b) => b.g);

describe("sudoku phone card", () => {
  it("shows the grid with its givens, boxes and lettered squares", () => {
    const card = numberPuzzleCard(en, "en");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Sudoku");
    expect(card.b[1].p).toContain("in letter order");
    const grid = gridOf(card);
    expect(grid).toMatchObject({ box: [2, 3], num: 1 });
    expect(grid.ltr).toBeUndefined();
    const plan = planNumberPuzzle(en);
    grid.g.flat().forEach((v, i) => {
      const mark = plan.marks.find((m) => m.cell === i);
      expect(v).toBe(plan.puzzle[i] ? String(plan.puzzle[i]) : mark ? "?" + mark.label : "?");
    });
    expect(card.b.at(-2)).toEqual({ fill: "Code:", f: [4], ltr: 1 });
    expect(card.b.at(-1)).toEqual({ c: "A B C D", ltr: 1 });
  });

  it("follows the tool's defaults with empty settings", () => {
    expect(numberPuzzleCard({}, "en")).toEqual(numberPuzzleCard(en, "en"));
  });

  it("takes each size with its boxes", () => {
    expect(gridOf(numberPuzzleCard({ ...en, size: 4 }, "en")).box).toEqual([2, 2]);
    const nine = gridOf(numberPuzzleCard({ ...en, size: 9, code: "918" }, "en"));
    expect(nine.box).toEqual([3, 3]);
    expect(nine.g).toHaveLength(9);
    expect(nine.g.flat().filter((v) => /^\?[A-H]$/.test(v))).toHaveLength(3);
  });

  it("never holds the solution or the code", () => {
    for (const s of [en, { ...en, size: 9, level: "hard", code: "4271" }]) {
      const plan = planNumberPuzzle(s);
      const cells = gridOf(numberPuzzleCard(s, "en")).g.flat();
      cells.forEach((v, i) => {
        if (!plan.puzzle[i]) expect(v[0]).toBe("?");
      });
      expect(JSON.stringify(numberPuzzleCard(s, "en"))).not.toContain(plan.code);
    }
  });

  it("reads right to left in Hebrew, the grid mirrored so it looks as printed", () => {
    const card = numberPuzzleCard(en, "he");
    expect(card.d).toBe("rtl");
    expect(card.b[0].h).toBe("סודוקו");
    const ltrRows = gridOf(numberPuzzleCard(en, "en")).g;
    expect(gridOf(card).g).toEqual(ltrRows.map((r) => [...r].reverse()));
  });

  it("speaks Spanish left to right in Spanish", () => {
    const card = numberPuzzleCard(en, "es");
    expect(card.d).toBe("ltr");
    expect(card.b[1].p).toContain("Rellenad la cuadrícula");
  });

  it("leaves out the instructions when they aren't printed, but says how to read the code", () => {
    const card = numberPuzzleCard({ ...en, instructions: false }, "en");
    expect(card.b[1].p).toBe("The digits in the lettered squares, in letter order, are the code.");
  });

  it("has no code boxes without a code", () => {
    const card = numberPuzzleCard({ ...en, codeLength: 0 }, "en");
    expect(card.b.some((b) => b.fill != null)).toBe(false);
    expect(gridOf(card).g.flat().some((v) => v.length > 1)).toBe(false);
  });

  it("is null when the settings have errors", () => {
    expect(numberPuzzleCard({ ...en, code: "12x" }, "en")).toBeNull();
    expect(numberPuzzleCard({ ...en, code: "79" }, "en")).toBeNull();
  });
});
