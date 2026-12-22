import { describe, expect, it } from "vitest";
import { build, planPyramid, propagate, topRange } from "./pyramid.js";

const knownFrom = (p) => p.rows.map((row, r) => row.map((v, i) => (p.given.includes(`${r},${i}`) ? v : null)));

describe("number pyramid", () => {
  it("adds each pair of bricks into the one above", () => {
    expect(build([1, 2, 3])).toEqual([[1, 2, 3], [3, 5], [8]]);
  });

  it("puts the code at the top, for every level and size", () => {
    for (const level of ["easy", "medium", "hard"])
      for (const rows of [3, 4, 5, 6])
        for (const seed of [1, 2, 3]) {
          const code = String(Math.max(topRange(rows)[0], 40 * rows + seed));
          const p = planPyramid({ code, rows, level, seed });
          expect(p.problems).toEqual([]);
          expect(p.rows.at(-1)[0]).toBe(+code);
          expect(p.rows[0].every((v) => v >= 1 && v <= 99)).toBe(true);
          // What is printed leads to every brick, and never shows the top.
          expect(p.given).not.toContain(`${rows - 1},0`);
          const solved = propagate(knownFrom(p));
          expect(solved).toEqual(p.rows);
        }
  });

  it("prints one of the two bricks under the top when easy or medium, and neither when hard", () => {
    for (const rows of [3, 4, 5, 6])
      for (const seed of [1, 2, 3, 4]) {
        const code = String(40 * rows + seed);
        const under = (level) => planPyramid({ code, rows, level, seed }).given.filter((k) => k.startsWith(`${rows - 2},`)).length;
        expect(under("easy")).toBe(1);
        expect(under("medium")).toBe(1);
        expect(under("hard")).toBe(0);
      }
  });

  it("prints fewer bricks the harder it is", () => {
    const n = (level) => planPyramid({ code: "250", rows: 5, level, seed: 4 }).given.length;
    expect(n("easy")).toBe(6); // the base and one brick under the top
    expect(n("hard")).toBeLessThanOrEqual(n("medium"));
  });

  it("says when the code can't be the top of the pyramid", () => {
    expect(planPyramid({ code: "3", rows: 4 }).problems[0].code).toBe("py-range");
    expect(planPyramid({ code: "99999", rows: 4 }).problems[0].code).toBe("py-range");
    expect(planPyramid({ code: "12x" }).problems[0].code).toBe("py-digits");
    expect(planPyramid({ code: "" }).problems[0].code).toBe("py-empty");
  });
});
