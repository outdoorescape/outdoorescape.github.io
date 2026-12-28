import { describe, expect, it } from "vitest";
import { distances, endpoints, generateMaze, isPerfect, mulberry32, neighbours, normalize, pathBetween, planLetterMaze, spread } from "./maze.js";

/** Every simple route between two cells, by exhaustive search (small mazes only). */
function countRoutes(maze, a, b) {
  const seen = new Set([a]);
  const rec = (i) => {
    if (i === b) return 1;
    let n = 0;
    for (const j of neighbours(maze, i)) {
      if (seen.has(j)) continue;
      seen.add(j);
      n += rec(j);
      seen.delete(j);
    }
    return n;
  };
  return rec(a);
}

describe("generateMaze", () => {
  for (const [r, c, seed] of [[5, 5, 1], [8, 12, 2], [20, 14, 3], [1, 6, 4]]) {
    it(`is perfect: connected and without loops (${r}×${c})`, () => {
      const maze = generateMaze(r, c, mulberry32(seed));
      expect(isPerfect(maze)).toBe(true);
    });
  }

  it("opens walls on both sides", () => {
    const maze = generateMaze(6, 7, mulberry32(9));
    for (let i = 0; i < 42; i++) for (const j of neighbours(maze, i)) expect(neighbours(maze, j)).toContain(i);
  });

  it("has exactly one route from start to finish", () => {
    const maze = generateMaze(5, 6, mulberry32(5));
    const [a, b] = endpoints(5, 6, false);
    expect(countRoutes(maze, a, b)).toBe(1);
    const path = pathBetween(maze, a, b);
    expect(path[0]).toBe(a);
    expect(path.at(-1)).toBe(b);
    for (let k = 1; k < path.length; k++) expect(neighbours(maze, path[k - 1])).toContain(path[k]);
  });

  it("detects a loop", () => {
    const maze = generateMaze(3, 3, mulberry32(1));
    // Open every wall: now there are loops.
    for (let i = 0; i < 9; i++) maze.open[i] = 15;
    expect(isPerfect(maze)).toBe(false);
  });
});

describe("spread", () => {
  it("gives increasing indexes inside the path", () => {
    expect(spread(10, 5)).toEqual([1, 3, 5, 7, 9]);
    expect(spread(4, 4)).toEqual([0, 1, 2, 3]);
  });
});

describe("planLetterMaze", () => {
  const read = (plan) => plan.path.map((i) => (plan.slots.includes(i) ? plan.letters[i] : "")).join("");

  it("spells the message along the route, in order", () => {
    const plan = planLetterMaze({ message: "Look under the rock", seed: 3 });
    expect(plan.problems).toEqual([]);
    expect(read(plan)).toBe("LOOKUNDERTHEROCK");
    // Off the message's cells, the route holds no letters.
    expect(plan.path.filter((i) => plan.letters[i]).length).toBe(16);
  });

  it("reads Hebrew from the top right corner", () => {
    const plan = planLetterMaze({ message: "הקוד הוא 4815", seed: 2 });
    expect(plan.rtl).toBe(true);
    expect(plan.start).toBe(plan.cols - 1);
    expect(read(plan)).toBe(normalize("הקודהוא4815").join(""));
  });

  it("keeps decoys off the route and near it when asked", () => {
    const near = planLetterMaze({ message: "secret", decoys: "near", seed: 4, rows: 12, cols: 10 });
    const dist = distances({ rows: near.rows, cols: near.cols, open: near.open }, near.path);
    for (const i of near.decoyCells) {
      expect(near.path).not.toContain(i);
      expect(dist[i]).toBeGreaterThan(0);
    }
    const none = planLetterMaze({ message: "secret", decoys: "none", seed: 4 });
    expect(none.decoyCells).toEqual([]);
    expect(none.letters.filter(Boolean)).toHaveLength(6);
  });

  it("grows the maze with the level", () => {
    const easy = planLetterMaze({ message: "Look under the rock", level: "easy", seed: 1 });
    const hard = planLetterMaze({ message: "Look under the rock", level: "hard", seed: 1 });
    expect(hard.path.length).toBeGreaterThan(easy.path.length);
    expect(hard.path.length).toBeGreaterThanOrEqual(16 * 4);
  });

  it("is reproducible from the seed", () => {
    expect(planLetterMaze({ message: "abc", seed: 7 }).letters).toEqual(planLetterMaze({ message: "abc", seed: 7 }).letters);
  });

  it("reports a message longer than the route and suggests a size", () => {
    const p = planLetterMaze({ message: "Look under the big rock", rows: 4, cols: 4 });
    expect(p.problems[0]).toMatchObject({ code: "lm-too-short", letters: 19 });
    expect(p.problems[0].rows * p.problems[0].cols).toBeGreaterThan(16);
    expect(planLetterMaze({ message: " !? " }).problems[0].code).toBe("lm-no-message");
  });
});

describe("Spanish", () => {
  it("drops accents, keeps Ñ, and takes decoys from the Spanish alphabet", () => {
    expect(normalize("¡Señal aquí!").join("")).toBe("SEÑALAQUI");
    const plan = planLetterMaze({ message: "Buscad bajo la acacia", ui: "es", seed: 1 });
    expect(plan.problems.filter((p) => p.level === "error")).toEqual([]);
    expect(plan.lang).toBe("es");
    expect(plan.rtl).toBe(false);
    expect(plan.slots.map((i) => plan.letters[i]).join("")).toBe("BUSCADBAJOLAACACIA");
    const decoys = new Set();
    for (let seed = 1; seed <= 20; seed++) {
      const p = planLetterMaze({ message: "año", ui: "es", seed });
      p.decoyCells.forEach((i) => decoys.add(p.letters[i]));
    }
    for (const ch of decoys) expect("ABCDEFGHIJKLMNÑOPQRSTUVWXYZ").toContain(ch);
    expect(planLetterMaze({ message: "Look here", seed: 1 }).lang).toBe("en");
  });
});
