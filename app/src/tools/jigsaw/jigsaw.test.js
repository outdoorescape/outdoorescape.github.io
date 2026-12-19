import { describe, expect, it } from "vitest";
import { edgePath, planJigsaw } from "./jigsaw.js";

const endOf = (d) => d.trim().split(/[\sCL]+/).pop().split(",").map(Number);

describe("edgePath", () => {
  it("ends at the edge's end, with or without a tab", () => {
    expect(endOf(edgePath(0, 10, 40, 10, { rng: () => 0.3 }))).toEqual([40, 10]);
    expect(endOf(edgePath(0, 10, 40, 10, { tab: false }))).toEqual([40, 10]);
  });

  it("puts the knob on the side given by flip", () => {
    const ys = (d) => d.replace(/[MC]/g, " ").trim().split(/\s+/).map((p) => +p.split(",")[1]);
    const up = ys(edgePath(0, 0, 40, 0, { flip: 1, rng: () => 0.5 }));
    const down = ys(edgePath(0, 0, 40, 0, { flip: -1, rng: () => 0.5 }));
    expect(Math.max(...up)).toBeGreaterThan(8);
    expect(Math.min(...down)).toBeLessThan(-8);
  });
});

describe("planJigsaw", () => {
  it("makes rows × cols pieces with every label once", () => {
    const plan = planJigsaw({ width: 180, height: 120, rows: 3, cols: 4, seed: 2 });
    expect(plan.pieces).toHaveLength(12);
    expect(plan.pieces.map((p) => p.label).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(plan.cuts.match(/M/g)).toHaveLength(2 + 3);
    expect(plan.problems).toEqual([]);
  });

  it("is the same for the same seed and differs for another", () => {
    const a = planJigsaw({ width: 100, height: 100, seed: 3 });
    expect(planJigsaw({ width: 100, height: 100, seed: 3 })).toEqual(a);
    expect(planJigsaw({ width: 100, height: 100, seed: 4 }).cuts).not.toBe(a.cuts);
  });

  it("refuses a single piece and warns about tiny pieces", () => {
    expect(planJigsaw({ width: 100, height: 100, rows: 1, cols: 1 }).problems[0].code).toBe("jigsaw-one-piece");
    expect(planJigsaw({ width: 100, height: 100, rows: 8, cols: 8 }).problems[0].code).toBe("jigsaw-small");
  });
});
