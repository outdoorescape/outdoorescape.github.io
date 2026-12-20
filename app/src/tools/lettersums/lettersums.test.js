import { describe, expect, it } from "vitest";
import { countSolutions, LEVELS, planLetterSums } from "./lettersums.js";

describe("letter sums", () => {
  it("solves the classic SEND + MORE = MONEY", () => {
    expect(countSolutions("SEND", "MORE", "MONEY")).toBe(1);
    expect(countSolutions("AB", "AB", "CD", {}, 100)).toBeGreaterThan(1);
    expect(countSolutions("A", "A", "B", { A: 3, B: 7 })).toBe(0);
  });

  it("makes sums with one solution whose letters give the code", () => {
    for (const level of Object.keys(LEVELS))
      for (const code of ["472", "0", "1100", "90817"])
        for (const [alphabet, seed] of [["ABCDEFGHIJKLMNOPQRSTUVWXYZ", 1], ["אבגדהוזחטיכלמנסעפצקרשת", 2]]) {
          const p = planLetterSums({ code, level, alphabet, seed });
          expect(p.problems.filter((x) => x.level === "error"), `${level} ${code}`).toEqual([]);
          const given = Object.fromEntries(p.given.map((g) => [g.letter, g.digit]));
          expect(countSolutions(...p.rows, given)).toBe(1);
          expect(p.numbers[0] + p.numbers[1]).toBe(p.numbers[2]);
          expect(p.given.length).toBeLessThanOrEqual(LEVELS[level].clues);
          // The code's letters, read as the solution's digits.
          const digitOf = new Map();
          p.rows.forEach((w, i) => [...w].forEach((l, j) => digitOf.set(l, Number(String(p.numbers[i])[j]))));
          expect(p.codeWord.map((l) => digitOf.get(l)).join("")).toBe(code);
          for (const ch of p.rows.join("")) expect(alphabet).toContain(ch);
        }
  });

  it("says what's wrong with the code", () => {
    expect(planLetterSums({ code: "" }).problems[0].code).toBe("ls-no-code");
    expect(planLetterSums({ code: "1234567" }).problems[0].code).toBe("ls-too-long");
  });
});
