import { describe, it, expect } from "vitest";
import { KIND, NAMES, ORIENT, PIECES, flip, norm, outlineOf, triAt, turn } from "./pieces.js";
import { MAX_DIGITS, planTangram, shapeBounds, solve } from "./tangram.js";

const key = (r, c, t) => `${r},${c},${t}`;
const square = () => {
  const out = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let t = 0; t < 4; t++) out.push([r, c, t]);
  return out;
};

describe("tangram pieces", () => {
  it("cuts the classic square into its seven pieces, 64 small triangles in all", () => {
    expect(NAMES.map((n) => PIECES[n].length)).toEqual([16, 16, 8, 8, 8, 4, 4]);
    expect(NAMES.flatMap((n) => PIECES[n])).toHaveLength(64);
  });

  it("turns and flips each piece into its distinct orientations", () => {
    expect(NAMES.map((n) => ORIENT[n].length)).toEqual([4, 4, 4, 1, 4, 4, 4]);
    // Four quarter turns, or two flips, bring a piece back.
    for (const n of NAMES) {
      const p = PIECES[n];
      expect(norm(turn(turn(turn(turn(p)))))).toEqual(p);
      expect(norm(flip(flip(p)))).toEqual(p);
    }
  });

  it("outlines a piece by its corners", () => {
    expect(outlineOf(PIECES.Q)[0]).toHaveLength(4);
    expect(outlineOf(PIECES.P)[0]).toHaveLength(4);
    expect(outlineOf(PIECES.L1)[0]).toHaveLength(3);
    const sq = outlineOf(square());
    expect(sq).toHaveLength(1);
    expect(sq[0].map((p) => p.join()).sort()).toEqual(["0,0", "0,4", "4,0", "4,4"]);
  });

  it("finds the classic square's fillings (its turns and mirror images)", () => {
    expect(solve(square()).count).toBe(8);
  });
});

// Every filling, found the slow, plain way: to check the planner's marks.
function allFillings(tris) {
  const free = new Set(tris.map((x) => key(...x)));
  const order = tris.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  const owner = new Map();
  const used = new Set();
  const out = [];
  const go = () => {
    const first = order.find((x) => !owner.has(key(...x)));
    if (!first) {
      out.push(new Map(owner));
      return;
    }
    for (const n of NAMES) {
      if (used.has(n)) continue;
      // An alike piece only after its twin, as the planner counts.
      if ((n === "L2" && !used.has("L1")) || (n === "S2" && !used.has("S1"))) continue;
      for (const o of ORIENT[n]) {
        for (const [ar, ac, at] of o) {
          if (at !== first[2]) continue;
          const placed = o.map(([r, c, t]) => [r - ar + first[0], c - ac + first[1], t]);
          if (!placed.every((x) => free.has(key(...x)) && !owner.has(key(...x)))) continue;
          for (const x of placed) owner.set(key(...x), KIND[n]);
          used.add(n);
          go();
          used.delete(n);
          for (const x of placed) owner.delete(key(...x));
        }
      }
    }
  };
  go();
  return out;
}

describe("planning a silhouette", () => {
  for (const [code, seed, paper, unit] of [["472", 1, "A4", 25], ["47213", 3, "A4", 25], ["81", 2, "A5", 20], ["9051", 4, "A4", 30]]) {
    it(`marks only spots every filling covers with the same kind of piece (${code}, seed ${seed}, ${paper})`, () => {
      const plan = planTangram({ code, seed, paper, unit });
      expect(plan.problems.filter((p) => p.level === "error")).toEqual([]);
      expect(plan.marks.map((m) => m.n)).toEqual([...code].map((_, i) => i + 1));
      // The marked kinds carry the code's digits, in order.
      expect(plan.marks.map((m) => plan.digits[m.kind]).join("")).toBe(code);
      expect(new Set(plan.marks.map((m) => m.kind)).size).toBe(code.length);
      // Alike pieces share their digit.
      for (const p of plan.pieces) expect(p.digit).toBe(plan.digits[p.kind]);
      const fillings = allFillings(plan.tris);
      expect(fillings.length).toBe(plan.ways);
      for (const m of plan.marks) {
        const spot = m.big ? [Math.floor(m.y), Math.floor(m.x), 0] : triAt(m.x, m.y);
        for (const f of fillings) expect(f.get(key(...spot))).toBe(m.kind);
      }
      // The answer key's filling uses each piece once, covering the shape.
      expect(plan.pieces.map((p) => p.tris.length)).toEqual([16, 16, 8, 8, 8, 4, 4]);
      expect(plan.tris).toHaveLength(64);
    });
  }

  it("fits the shape on its page", () => {
    const plan = planTangram({ code: "472", seed: 1, paper: "A4", unit: 25 });
    const b = shapeBounds("A4", 25);
    expect(plan.cols).toBeLessThanOrEqual(b.cols);
    expect(plan.rows).toBeLessThanOrEqual(b.rows);
  });

  it("says what is wrong", () => {
    expect(planTangram({ code: "" }).problems[0].code).toBe("tg-no-code");
    expect(planTangram({ code: "123456" }).problems[0]).toMatchObject({ code: "tg-too-long", max: MAX_DIGITS });
    expect(planTangram({ code: "4-7" }).problems.some((p) => p.code === "tg-only-digits")).toBe(true);
    expect(planTangram({ code: "47", paper: "A6", unit: 40 }).problems.at(-1).code).toBe("tg-too-big");
  });

  it("gives the same silhouette for the same settings, and another for another seed", () => {
    const a = planTangram({ code: "472", seed: 5 });
    expect(planTangram({ code: "472", seed: 5 })).toEqual(a);
    expect(JSON.stringify(planTangram({ code: "472", seed: 6 }).tris)).not.toBe(JSON.stringify(a.tris));
  });
});
