import { describe, expect, it } from "vitest";
import { gridFor, planPictureDiff } from "./picturediff.js";

const ids = (list) => list.map((x) => x.id).sort();

describe("what's missing", () => {
  it("leaves the answer out of the second picture, and nothing else", () => {
    const p = planPictureDiff({ answer: "bed", level: "medium", seed: 3 });
    expect(p.a).toHaveLength(9);
    expect(p.b).toHaveLength(8);
    expect(p.a.some((x) => x.id === "bed")).toBe(true);
    expect(p.b.some((x) => x.id === "bed")).toBe(false);
    expect(ids(p.a.filter((x) => x.id !== "bed"))).toEqual(ids(p.b));
  });

  it("adds the answer to the second picture in the other mode", () => {
    const p = planPictureDiff({ answer: "tree", where: "park", mode: "extra", seed: 2 });
    expect(p.b.length - p.a.length).toBe(1);
    expect(p.b.some((x) => x.id === "tree")).toBe(true);
    // Outside things keep a tree company.
    expect(p.b.every((x) => ["tree", "flower", "mailbox", "slide", "fountain", "sign", "ball", "bike", "car", "bucket", "rock", "tent"].includes(x.id))).toBe(true);
  });

  it("keeps the things where they were, except at the hard level", () => {
    const easy = planPictureDiff({ answer: "sofa", level: "easy", seed: 5 });
    for (const x of easy.b) expect(easy.a.find((y) => y.id === x.id)).toMatchObject({ x: x.x, y: x.y });
    const hard = planPictureDiff({ answer: "sofa", level: "hard", seed: 5 });
    const moved = hard.b.filter((x) => {
      const y = hard.a.find((z) => z.id === x.id);
      return y.x !== x.x || y.y !== x.y;
    });
    expect(moved.length).toBeGreaterThan(0);
  });

  it("puts every thing inside its picture, never two in one spot", () => {
    for (let seed = 1; seed < 20; seed++) {
      const p = planPictureDiff({ answer: "shoe", level: "hard", seed });
      for (const x of p.a) {
        expect(x.x).toBeGreaterThan(0);
        expect(x.x).toBeLessThan(1);
        expect(x.y).toBeGreaterThan(0);
        expect(x.y).toBeLessThan(1);
      }
      const spots = p.a.map((x) => `${Math.floor(x.x * p.cols)},${Math.floor(x.y * p.rows)}`);
      expect(new Set(spots).size).toBe(spots.length);
    }
  });

  it("asks for an answer", () => {
    expect(planPictureDiff({ answer: "" }).problems[0].code).toBe("pd-no-answer");
  });

  it("lays out enough cells", () => {
    for (const n of [6, 9, 12]) {
      const { cols, rows } = gridFor(n, 1.3);
      expect(cols * rows).toBeGreaterThanOrEqual(n);
    }
  });
});
