import { describe, expect, it } from "vitest";
import { tIn } from "../../i18n.js";
import "./messages.js";
import { allCodes, fitting, makeClues, planBulls, readCode, score, splitClues } from "./bulls.js";

describe("bulls and cows", () => {
  it("scores right-in-place and right-elsewhere digits", () => {
    expect(score("3704", "3407")).toEqual({ bulls: 2, cows: 2 });
    expect(score("3704", "5689")).toEqual({ bulls: 0, cows: 0 });
    expect(score("3704", "0123")).toEqual({ bulls: 0, cows: 2 });
  });

  it("counts every code of different digits", () => {
    expect(allCodes(3).length).toBe(720);
    expect(allCodes(4).length).toBe(5040);
  });

  it("refuses codes a lock of this kind can't have", () => {
    expect(readCode("3374").problems[0].code).toBe("bc-repeat");
    expect(readCode("12").problems[0].code).toBe("bc-length");
    expect(readCode("12a4").problems[0].code).toBe("bc-not-digits");
    expect(readCode("37 04")).toEqual({ code: "3704", problems: [] });
  });

  it("makes clues that only the code fits, at every level", () => {
    for (const code of ["3704", "582", "60417"]) {
      for (const level of ["easy", "medium", "hard"]) {
        for (const seed of [1, 2, 3]) {
          const clues = makeClues(code, { level, seed });
          expect(fitting(code.length, clues)).toEqual([code]);
          expect(clues.every((c) => c.guess !== code)).toBe(true);
        }
      }
    }
    // 27 games, 5-digit ones among them: more than the usual time when every test runs at once.
  }, 30000);

  it("checks the organiser's own guesses and says how many codes are left", () => {
    const own = planBulls({ code: "3704", own: "1234\n5678", useOwn: true });
    expect(own.problems[0].code).toBe("bc-not-unique");
    expect(own.problems[0].count).toBeGreaterThan(1);
    const plan = planBulls({ code: "3704", seed: 4 });
    const again = planBulls({ code: "3704", own: plan.clues.map((c) => c.guess).join("\n"), useOwn: true });
    expect(again.problems).toEqual([]);
    expect(again.left.at(-1)).toBe(1);
    expect(planBulls({ code: "3704", own: "37a4", useOwn: true }).problems[0].code).toBe("bc-bad-guess");
    expect(planBulls({ code: "3704", own: "3704", useOwn: true }).problems.map((p) => p.code)).toContain("bc-gives-away");
  });

  it("splits clues across cards, earlier cards fuller", () => {
    expect(splitClues([1, 2, 3, 4, 5], 2).map((c) => c.length)).toEqual([3, 2]);
    expect(splitClues([1, 2], 3).map((c) => c.length)).toEqual([1, 1]);
  });
});

describe("Spanish feedback", () => {
  it("counts in Spanish, singular and plural", () => {
    const f = (bulls, cows) => tIn("es", "bc.sheet.feedback", { bulls, cows });
    expect(f(0, 0)).toBe("Ninguna cifra es correcta");
    expect(f(1, 0)).toBe("Una cifra es correcta y está en su sitio");
    expect(f(0, 2)).toBe("Dos cifras son correctas pero están en otro sitio");
    expect(f(2, 1)).toBe("Dos cifras son correctas y están en su sitio; una cifra es correcta pero está en otro sitio");
  });
});
