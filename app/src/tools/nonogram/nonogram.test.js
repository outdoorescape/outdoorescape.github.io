import { describe, expect, it } from "vitest";
import { clueOf, planNonogram, solve, solveLine, textToPicture, UNKNOWN } from "./nonogram.js";

const pic = (rows) => rows.map((r) => [...r].map((ch) => (ch === "#" ? 1 : 0)));

describe("nonogram", () => {
  it("reads clues", () => {
    expect(clueOf([1, 1, 0, 1, 0, 0, 1, 1, 1])).toEqual([2, 1, 3]);
    expect(clueOf([0, 0])).toEqual([]);
  });

  it("solves a line the way a person does", () => {
    // 10 squares, a run of 8: the middle 6 must be filled.
    expect(solveLine([8], Array(10).fill(UNKNOWN))).toEqual([-1, -1, 1, 1, 1, 1, 1, 1, -1, -1]);
    expect(solveLine([3, 1], [-1, -1, -1, -1, -1])).toEqual([1, 1, 1, 0, 1]);
    expect(solveLine([], [-1, -1])).toEqual([0, 0]);
    expect(solveLine([2], [1, 0, 1])).toBe(null);
  });

  it("solves a picture line by line", () => {
    const p = pic(["#....", "#....", "#....", "#....", "#####"]);
    const grid = solve(p.map(clueOf), p[0].map((_, c) => clueOf(p.map((r) => r[c]))));
    expect(grid).toEqual(p);
  });

  it("stops where line logic can't decide (the A's legs could shift)", () => {
    const p = pic([".###.", "#...#", "#####", "#...#", "#...#"]);
    const grid = solve(p.map(clueOf), p[0].map((_, c) => clueOf(p.map((r) => r[c]))));
    expect(grid.flat()).toContain(UNKNOWN);
    expect(planNonogram(p).given.length).toBeGreaterThan(0);
  });

  it("gives squares when line logic can't finish, and then it can", () => {
    // Two diagonals: the clues fit two pictures.
    const p = pic(["#.", ".#"]);
    const plan = planNonogram(p, { seed: 1 });
    expect(plan.given.length).toBeGreaterThan(0);
    const start = p.map((row) => row.map(() => UNKNOWN));
    for (const [r, c] of plan.given) start[r][c] = p[r][c];
    expect(solve(plan.rowClues, plan.colClues, start)).toEqual(p);
  });

  it("plans digits drawn on bigger grids without guessing", () => {
    const seven = textToPicture(["#######", "......#", ".....#.", "....#..", "...#...", "..#....", "..#...."].join("\n"), 7, 7);
    const plan = planNonogram(seven, { seed: 3 });
    const start = seven.map((row) => row.map(() => UNKNOWN));
    for (const [r, c] of plan.given) start[r][c] = seven[r][c];
    expect(solve(plan.rowClues, plan.colClues, start)).toEqual(seven);
  });

  it("says when the picture is empty", () => {
    expect(planNonogram(pic(["..", ".."])).problems[0].code).toBe("ng-empty");
  });
});
