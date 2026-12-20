import { describe, expect, it } from "vitest";
import { DIGITS, encodeEq, fixes, isTrue, planMatchsticks, puzzlesFor, readEq } from "./matchstick.js";

describe("matchstick equations", () => {
  it("draws the digits with the usual number of matches", () => {
    expect(DIGITS.map((d) => d.length)).toEqual([6, 2, 5, 5, 4, 5, 6, 3, 7, 6]);
  });

  it("finds the one move that fixes 5 + 7 = 7", () => {
    const found = fixes(encodeEq({ a: 5, plus: true, b: 7, c: 7 }), "move");
    expect(found.map((f) => readEq(f.slots))).toEqual([{ a: 6, plus: true, b: 1, c: 7 }]);
  });

  it("keeps only false puzzles with exactly one fix, giving the digit", () => {
    for (const kind of ["move", "remove", "add"]) {
      for (let d = 0; d <= 9; d++) {
        const list = puzzlesFor(d, kind);
        expect(list.length).toBeGreaterThan(0);
        for (const p of list.slice(0, 8)) {
          expect(isTrue(readEq(p.slots))).toBe(false);
          const all = fixes(p.slots, kind);
          expect(all).toHaveLength(1);
          expect(readEq(all[0].slots).c).toBe(d);
        }
      }
    }
  });

  it("matches the number of matches to the kind of fix", () => {
    const count = (slots) => slots.reduce((n, v) => n + v.toString(2).replace(/0/g, "").length, 0);
    const { cards } = planMatchsticks({ code: "3141592653", kind: "mix", seed: 4 });
    expect(cards.map((c) => c.digit).join("")).toBe("3141592653");
    for (const c of cards) {
      const diff = count(c.fix.slots) - count(c.slots);
      expect(diff).toBe({ move: 0, remove: -1, add: 1 }[c.kind]);
    }
  });

  it("respects the signs asked for", () => {
    for (const ops of ["plus", "minus"]) {
      const { cards } = planMatchsticks({ code: "0123456789", kind: "move", ops, seed: 2 });
      for (const c of cards) expect(c.solved.plus).toBe(ops === "plus");
    }
  });

  it("explains a missing or too long code", () => {
    expect(planMatchsticks({ code: "" }).problems[0].code).toBe("mt-no-code");
    expect(planMatchsticks({ code: "1234567890123" }).problems.map((p) => p.code)).toContain("mt-too-long");
    expect(planMatchsticks({ code: "12a" }).problems.map((p) => p.code)).toContain("mt-only-digits");
  });
});
