import { describe, expect, it } from "vitest";
import { findPath, jumps, messageLetters, planKnight, solve } from "./knight.js";
import { mulberry32 } from "../lettermaze/maze.js";

describe("knight's path", () => {
  it("knows the jumps", () => {
    expect(jumps(8, 0).sort((a, b) => a - b)).toEqual([10, 17]);
    expect(jumps(8, 27)).toHaveLength(8);
  });

  it("finds paths with no shortcuts", () => {
    const n = 8;
    const path = findPath(n, 20, mulberry32(3));
    expect(path).toHaveLength(20);
    for (let k = 1; k < path.length; k++) {
      expect(jumps(n, path[k - 1])).toContain(path[k]);
      for (let j = 0; j < k - 1; j++) expect(jumps(n, path[j])).not.toContain(path[k]);
    }
  });

  it("reads back the message exactly, for many seeds and languages", () => {
    for (const [message, decoys] of [["חפשו מתחת לשיטה", "all"], ["Look under the acacia", "some"], ["4815162342", "all"], ["key", "none"]]) {
      for (let seed = 1; seed <= 15; seed++) {
        const plan = planKnight({ message, decoys, seed });
        expect(plan.problems.filter((p) => p.level === "error")).toEqual([]);
        expect(solve(plan).join("")).toBe(plan.letters.join(""));
      }
    }
  });

  it("puts decoys only where the path can't reach", () => {
    const plan = planKnight({ message: "Look under the acacia", decoys: "all", seed: 2 });
    const reach = new Set(plan.path.flatMap((sq) => jumps(plan.n, sq)));
    plan.cells.forEach((c, i) => {
      if (c.decoy) expect(reach.has(i)).toBe(false);
    });
    expect(plan.cells.some((c) => c.decoy)).toBe(true);
  });

  it("says when a message is too long", () => {
    expect(planKnight({ message: "x".repeat(20), size: 5 }).problems[0].code).toBe("kn-too-long-size");
    expect(planKnight({ message: "" }).problems[0].code).toBe("kn-no-message");
  });

  it("keeps Ñ on the board, takes accents off, and borrows Spanish decoys", () => {
    expect(messageLetters("Montaña, canción")).toEqual([..."MONTAÑACANCION"]);
    const plan = planKnight({ message: "La montaña", decoys: "all", seed: 2 });
    expect(plan.problems.filter((p) => p.level === "error")).toEqual([]);
    expect(plan.rtl).toBe(false);
    expect(solve(plan).join("")).toBe("LAMONTAÑA");
    const es = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ";
    expect(plan.cells.every((c) => !c.letter || es.includes(c.letter))).toBe(true);
  });
});
