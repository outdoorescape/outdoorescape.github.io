import { describe, expect, it } from "vitest";
import { countSolutions, evaluate, LEVELS, planPictureSums } from "./picturesums.js";

describe("picture equations", () => {
  it("does × before + and −", () => {
    expect(evaluate([0, "+", 1, "×", 2], [2, 3, 4])).toBe(14);
    expect(evaluate([0, "−", 1, "+", 2], [9, 3, 4])).toBe(10);
  });

  it("counts the solutions of a set of sums", () => {
    expect(countSolutions(1, [{ tokens: [0, "+", 0], result: 8 }])).toBe(1);
    expect(countSolutions(2, [{ tokens: [0, "+", 1], result: 8 }])).toBe(2);
    expect(countSolutions(1, [{ tokens: [0, "×", 0], result: 3 }])).toBe(0);
  });

  it("makes puzzles with one answer, the code, at every level", () => {
    for (const level of LEVELS)
      for (const code of ["472", "0", "1100", "90817", "31415926"])
        for (let seed = 1; seed <= 4; seed++) {
          const p = planPictureSums({ code, level, seed });
          expect(p.problems.filter((x) => x.level === "error"), `${level} ${code} ${seed}`).toEqual([]);
          const k = p.values.length;
          expect(countSolutions(k, p.equations)).toBe(1);
          expect(p.equations.length).toBeGreaterThanOrEqual(k);
          const keys = p.equations.map((e) => JSON.stringify([...e.tokens.map(String)].sort()) + e.result);
          expect(new Set(keys).size).toBe(keys.length);
          for (const e of p.equations) expect(evaluate(e.tokens, p.values)).toBe(e.result);
          expect(p.codeRow.map((i) => p.values[i]).join("")).toBe(code);
          if (level === "hard" && k > 1) for (const e of p.equations) expect(new Set(e.tokens.filter((_, i) => i % 2 === 0)).size).toBeGreaterThan(1);
        }
  });

  it("says what's wrong with the code", () => {
    expect(planPictureSums({ code: "" }).problems[0].code).toBe("ps-no-code");
    expect(planPictureSums({ code: "123456789" }).problems[0].code).toBe("ps-too-long");
    expect(planPictureSums({ code: "12a" }).problems[0].code).toBe("ps-only-digits");
  });
});
