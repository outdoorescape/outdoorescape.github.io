import { describe, expect, it } from "vitest";

const r = (v) => v.map((x) => Math.round(x) + 0);
import { fold, gluePairs, NETS, planCube, splitFour } from "./cube.js";
import { alphabetOf } from "../../alphabets.js";

const norm = (f) => f.N.map((x) => Math.round(x)).join(",");

describe("fold the cube", () => {
  it("folds every net into a whole cube, printed side out", () => {
    for (const net of NETS) {
      const frames = fold(net);
      expect(frames.every(Boolean)).toBe(true);
      expect(new Set(frames.map(norm)).size).toBe(6);
      for (const f of frames) {
        // The face is on the cube's side its outward normal names.
        const axis = f.N.findIndex((x) => Math.abs(x) > 0.5);
        const side = f.N[axis] > 0 ? 1 : 0;
        for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const p = f.O.map((x, k) => x + f.A[k] * u + f.B[k] * v);
          expect(Math.round(p[axis])).toBe(side);
          for (const x of p) expect(x).toBeGreaterThan(-1e-9), expect(x).toBeLessThan(1 + 1e-9);
        }
      }
      // 12 edges: 5 folds, 7 glued pairs.
      expect(gluePairs(net, frames)).toHaveLength(7);
    }
  });

  it("splits the message into four pieces in order", () => {
    expect(splitFour("WORD")).toEqual(["W", "O", "R", "D"]);
    expect(splitFour("SPRINGS")).toEqual(["SP", "RI", "NG", "S"]);
    expect(splitFour("מעיין").join("")).toBe("מעיין");
  });

  it("puts the pieces around the cube, each the right way up, starting at the star", () => {
    for (let seed = 1; seed <= 30; seed++)
      for (const rtl of [false, true]) {
        const p = planCube({ message: "ABCD", rtl, seed });
        const frames = fold(p.net);
        const ring = [1, 2, 3, 4].map((k) => p.faces.findIndex((f) => f.order === k));
        expect(ring.every((i) => i >= 0)).toBe(true);
        expect(p.faces[ring[0]].star).toBe(true);
        expect(ring.map((i) => p.faces[i].text).join("")).toBe("ABCD");
        for (let k = 0; k < 4; k++) {
          const f = frames[ring[k]];
          // Upright: the content's up on paper becomes the cube's top.
          const upOnPaper = { 0: f.B.map((x) => -x), 90: f.A, 180: f.B, 270: f.A.map((x) => -x) }[p.faces[ring[k]].turn];
          expect(r(upOnPaper)).toEqual(r(p.top));
          // The next piece is on the reader's right (left for right-to-left).
          const n = frames[ring[(k + 1) % 4]].N;
          const right = [
            -f.N[1] * p.top[2] + f.N[2] * p.top[1],
            -f.N[2] * p.top[0] + f.N[0] * p.top[2],
            -f.N[0] * p.top[1] + f.N[1] * p.top[0],
          ];
          expect(r(n)).toEqual(r(right.map((x) => (rtl ? -x : x))));
        }
        expect(p.pairs).toHaveLength(7);
      }
  });

  it("takes a Spanish message and Spanish decoy letters", () => {
    const abc = alphabetOf("es");
    expect(abc).toContain("Ñ");
    const p = planCube({ message: "AÑOS", seed: 3, decoys: true, alphabet: abc });
    expect(p.problems).toEqual([]);
    expect([1, 2, 3, 4].map((k) => p.faces.find((f) => f.order === k).text).join("")).toBe("AÑOS");
    const decoys = p.faces.filter((f) => f.role !== "belt").map((f) => f.text).join("");
    expect(decoys).toHaveLength(2);
    expect([...decoys].every((ch) => abc.includes(ch))).toBe(true);
  });

  it("says when the message won't fit", () => {
    expect(planCube({ message: " " }).problems[0].code).toBe("cube-no-message");
    expect(planCube({ message: "x".repeat(13) }).problems[0].code).toBe("cube-too-long");
    expect(planCube({ message: "AB" }).problems[0].code).toBe("cube-short");
  });
});
