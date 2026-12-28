import { describe, it, expect } from "vitest";
import { NAMES, PIECES, flatPiece, planPentomino, solve, shapeBounds } from "./pentomino.js";

const key = (r, c) => `${r},${c}`;

describe("pentomino pieces", () => {
  it("has the twelve pieces of five squares", () => {
    expect(NAMES.join("")).toBe("FILNPTUVWXYZ");
    for (const n of NAMES) expect(PIECES[n]).toHaveLength(5);
  });

  it("lays each piece flat for the cut-out sheet", () => {
    for (const n of NAMES) {
      const cells = flatPiece(n);
      const w = Math.max(...cells.map(([, c]) => c)) + 1;
      const h = Math.max(...cells.map(([r]) => r)) + 1;
      expect(w).toBeGreaterThanOrEqual(h);
    }
  });
});

describe("solving", () => {
  const box = (rows, cols) => {
    const out = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push([r, c]);
    return out;
  };

  it("finds the one way to fill a 1×5 strip with I", () => {
    expect(solve(box(1, 5), ["I"]).count).toBe(1);
  });

  it("finds the 7 known fillings of a 3×5 box by three different pieces, each in its 4 mirror images", () => {
    const found = [];
    for (let a = 0; a < 12; a++)
      for (let b = a + 1; b < 12; b++)
        for (let c = b + 1; c < 12; c++) {
          const names = [NAMES[a], NAMES[b], NAMES[c]];
          const { count } = solve(box(3, 5), names, 100);
          if (count) found.push(`${names.join("")}:${count}`);
        }
    expect(found).toEqual(["FPU:4", "LNV:4", "LPV:4", "LTY:4", "NPU:4", "PUV:4", "PUY:4"]);
  });

  it("stops counting at the cap", () => {
    expect(solve(box(5, 6), ["F", "L", "N", "P", "U", "Y"], 3).count).toBeLessThanOrEqual(3);
  });
});

describe("planning a silhouette", () => {
  for (const pieces of [3, 5, 8]) {
    it(`fills the outline exactly with ${pieces} pieces, and marks squares every filling agrees on`, () => {
      for (const seed of [1, 2, 3, 4]) {
        const plan = planPentomino({ code: "472", pieces, seed });
        expect(plan.problems.filter((p) => p.level === "error")).toEqual([]);
        expect(plan.pieces).toHaveLength(pieces);
        expect(plan.cells).toHaveLength(5 * pieces);
        // The pieces of the filling cover the outline, each square once.
        const covered = plan.pieces.flatMap((p) => p.cells.map(([r, c]) => key(r, c)));
        expect(new Set(covered).size).toBe(covered.length);
        expect(new Set(covered)).toEqual(new Set(plan.cells.map(([r, c]) => key(r, c))));
        // Marks in reading order, on different pieces, whose digits spell the code.
        expect(plan.marks.map((m) => m.n)).toEqual([1, 2, 3]);
        expect(new Set(plan.marks.map((m) => m.piece)).size).toBe(3);
        const digitOf = Object.fromEntries(plan.pieces.map((p) => [p.name, p.digit]));
        expect(plan.marks.map((m) => digitOf[m.piece]).join("")).toBe("472");
        // Every filling puts the same piece on each mark.
        const names = plan.pieces.map((p) => p.name);
        const { agree, first } = solve(plan.cells, names, 1000);
        for (const m of plan.marks) {
          const i = plan.cells.findIndex(([r, c]) => r === m.r && c === m.c);
          expect(agree[i]).toBe(true);
          expect(names[first[i]]).toBe(m.piece);
        }
        // Inside the page.
        expect(plan.cols).toBeLessThanOrEqual(plan.bounds.cols);
        expect(plan.rows).toBeLessThanOrEqual(plan.bounds.rows);
      }
    });
  }

  it("is the same for the same settings, and another seed gives another shape", () => {
    const a = planPentomino({ code: "58", pieces: 5, seed: 7 });
    expect(planPentomino({ code: "58", pieces: 5, seed: 7 })).toEqual(a);
    expect(planPentomino({ code: "58", pieces: 5, seed: 8 }).cells).not.toEqual(a.cells);
  });

  it("takes a code as long as the pieces allow, up to six digits", () => {
    expect(planPentomino({ code: "123456", pieces: 8 }).marks).toHaveLength(6);
    expect(planPentomino({ code: "1234", pieces: 3 }).problems.map((p) => p.code)).toContain("pt-too-long");
    expect(planPentomino({ code: "1234567", pieces: 8 }).problems.map((p) => p.code)).toContain("pt-too-long");
    expect(planPentomino({ code: "" }).problems.map((p) => p.code)).toContain("pt-no-code");
    expect(planPentomino({ code: "4-7" }).problems.map((p) => p.code)).toContain("pt-only-digits");
  });

  it("says when the pieces can't fit the page at that size", () => {
    expect(shapeBounds("A4", 20)).toMatchObject({ cols: 8, rows: 8 });
    expect(planPentomino({ code: "47", pieces: 8, paper: "A5", cell: 20 }).problems.map((p) => p.code)).toContain("pt-too-big");
    expect(planPentomino({ code: "47", pieces: 3, paper: "A5", cell: 20 }).problems.filter((p) => p.level === "error")).toEqual([]);
  });
});
