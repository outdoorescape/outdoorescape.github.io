import { describe, expect, it } from "vitest";
import { letterMazeCard, MAX_COLS } from "./phone.js";

const en = { message: "WELL", level: "easy", seed: 1 };
const he = { message: "חפשו מתחת לשיטה", level: "easy", seed: 3 };
const gridOf = (card) => card.b.find((b) => b.g);

describe("letter maze phone card", () => {
  it("draws a square a cell, with its walls, ↓ over the start and under the finish", () => {
    const card = letterMazeCard(en, "he");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Letter maze");
    const grid = gridOf(card);
    expect(grid).toMatchObject({ tap: "mark", ltr: 1 });
    const { g, w } = grid;
    const R = g.length - 2;
    const C = g[1].length;
    expect(w).toHaveLength(g.length);
    expect(g[0].filter((v) => v === "↓")).toHaveLength(1);
    expect(g.at(-1).filter((v) => v === "↓")).toHaveLength(1);
    const bits = (r, c) => parseInt(w[r + 1][c], 16);
    // Each wall drawn once (right and bottom; top and left only on the edge);
    // the outside is closed but for the start and finish.
    let open = 0;
    for (let r = 0; r < R; r++)
      for (let c = 0; c < C; c++) {
        if (c > 0) expect(bits(r, c) & 8).toBe(0);
        if (r > 0) expect(bits(r, c) & 1).toBe(0);
        if (c === 0) expect(bits(r, c) & 8).toBe(8);
        if (c === C - 1) expect(bits(r, c) & 2).toBe(2);
        if (c + 1 < C && !(bits(r, c) & 2)) open++;
        if (r + 1 < R && !(bits(r, c) & 4)) open++;
      }
    expect(open).toBe(R * C - 1); // a perfect maze
    expect(g[1].map((_, c) => bits(0, c) & 1).filter((b) => !b)).toHaveLength(1);
    expect(g[R].map((_, c) => bits(R - 1, c) & 4).filter((b) => !b)).toHaveLength(1);
    for (const ch of "WEL") expect(g.flat()).toContain(ch);
    expect(card.b.at(-1)).toEqual({ fill: "Message:", f: [1, 1, 1, 1] });
  });

  it("has only the message's letters when there are no decoys", () => {
    const g = gridOf(letterMazeCard({ ...en, decoys: "none" }, "en")).g;
    const letters = g.flat().filter((v) => v && v !== "#" && v !== "↓");
    expect(letters.sort()).toEqual(["E", "L", "L", "W"]);
  });

  it("reads right to left in Hebrew, the maze still left to right", () => {
    const card = letterMazeCard(he, "en");
    expect(card.d).toBe("rtl");
    expect(card.b[1].p).toContain("מצאו את הדרך");
    expect(gridOf(card).ltr).toBe(1);
    // The start is in the top right corner, where Hebrew reading starts.
    const top = gridOf(card).g[0];
    expect(top.at(-1)).toBe("↓");
    expect(card.b.at(-1).f).toHaveLength(13);
  });

  it("follows the tool's defaults", () => {
    const card = letterMazeCard({}, "en");
    expect(gridOf(card).g[0].length).toBeLessThanOrEqual(MAX_COLS);
    expect(card.b.at(-1).f).toHaveLength("LOOKUNDERTHEACACIA".length);
  });

  it("never holds the message", () => {
    for (const [s, msg] of [[en, "WELL"], [he, "חפשומתחתלשיטה"], [{}, "LOOKUNDERTHEACACIA"]]) {
      const json = JSON.stringify(letterMazeCard(s, "en"));
      expect(json).not.toContain(msg);
      expect(json).not.toMatch(/path|slots/);
    }
  });

  it("is null when the settings have errors or the maze is too wide for a phone", () => {
    expect(letterMazeCard({ message: "" }, "en")).toBeNull();
    expect(letterMazeCard({ message: "!!" }, "en")).toBeNull();
    expect(letterMazeCard({ message: "A LONG MESSAGE", rows: 2, cols: 2 }, "en")).toBeNull();
    expect(letterMazeCard({ message: "WELL", rows: 8, cols: MAX_COLS + 1 }, "en")).toBeNull();
    expect(letterMazeCard({ message: "WELL", rows: 8, cols: MAX_COLS }, "en")).not.toBeNull();
  });
});

describe("Spanish letter maze phone card", () => {
  it("starts from the Spanish sample with Spanish labels", () => {
    const card = letterMazeCard({}, "es");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Laberinto de letras");
    expect(card.b.at(-1).f).toHaveLength("BUSCADBAJOLAACACIA".length);
  });
});
