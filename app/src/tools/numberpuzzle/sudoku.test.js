import { describe, expect, it } from "vitest";
import { fullGrid, isValid, makePuzzle, mulberry32, planNumberPuzzle, solve } from "./sudoku.js";

describe("generator", () => {
  for (const size of [4, 6, 9]) {
    it(`fills a valid ${size}×${size} grid`, () => {
      const g = fullGrid(size, mulberry32(size));
      expect(g).toHaveLength(size * size);
      expect(isValid(g, size)).toBe(true);
    });
  }

  it("spots an invalid grid", () => {
    const g = fullGrid(4, mulberry32(1));
    [g[0], g[1]] = [g[1], g[0]];
    expect(isValid(g, 4)).toBe(false);
  });
});

describe("solver", () => {
  it("solves a puzzle back to its solution and counts several solutions", () => {
    const { puzzle, solution } = makePuzzle(9, 30, mulberry32(7));
    const r = solve(puzzle, 9);
    expect(r.count).toBe(1);
    expect(r.solution).toEqual(solution);
    expect(solve(Array(16).fill(0), 4).count).toBe(2);
    expect(solve([1, 1, ...Array(14).fill(0)], 4).count).toBe(0);
  });
});

describe("planNumberPuzzle", () => {
  for (const size of [4, 6, 9]) {
    for (const level of ["easy", "medium", "hard"]) {
      it(`has exactly one solution (${size}×${size}, ${level})`, () => {
        const plan = planNumberPuzzle({ size, level, codeLength: 4, seed: 2 });
        expect(plan.problems.filter((p) => p.level === "error")).toEqual([]);
        expect(isValid(plan.solution, size)).toBe(true);
        expect(solve(plan.puzzle, size).count).toBe(1);
        // Givens agree with the solution.
        plan.puzzle.forEach((v, i) => v && expect(v).toBe(plan.solution[i]));
        expect(plan.puzzle.filter(Boolean)).toHaveLength(plan.givens);
      });
    }
  }

  it("marks empty squares whose digits form the code", () => {
    const plan = planNumberPuzzle({ size: 6, codeLength: 5, seed: 4 });
    expect(plan.marks.map((m) => m.label).join("")).toBe("ABCDE");
    for (const m of plan.marks) {
      expect(plan.puzzle[m.cell]).toBe(0);
      expect(plan.solution[m.cell]).toBe(m.digit);
    }
    expect(plan.code).toBe(plan.marks.map((m) => m.digit).join(""));
    expect(new Set(plan.marks.map((m) => m.cell)).size).toBe(5);
  });

  it("finds squares for a wanted code, in order", () => {
    const plan = planNumberPuzzle({ size: 9, code: "4815", seed: 1 });
    expect(plan.code).toBe("4815");
    expect(plan.marks.map((m) => plan.solution[m.cell]).join("")).toBe("4815");
    expect(plan.marks.every((m) => plan.puzzle[m.cell] === 0)).toBe(true);
    expect(planNumberPuzzle({ size: 6, code: "6611", seed: 3 }).code).toBe("6611");
  });

  it("is reproducible from the seed", () => {
    expect(planNumberPuzzle({ size: 9, seed: 5 }).puzzle).toEqual(planNumberPuzzle({ size: 9, seed: 5 }).puzzle);
  });

  it("reports codes that can't be placed", () => {
    expect(planNumberPuzzle({ size: 6, code: "4807" }).problems[0]).toMatchObject({ code: "np-code-digit", digits: "8, 0, 7" });
    expect(planNumberPuzzle({ size: 4, code: "44444" }).problems[0].code).toBe("np-code-repeat");
    expect(planNumberPuzzle({ size: 9, code: "12a" }).problems[0].code).toBe("np-code-not-digits");
    expect(planNumberPuzzle({ size: 9, code: "123456789" }).problems[0].code).toBe("np-code-long");
  });
});
