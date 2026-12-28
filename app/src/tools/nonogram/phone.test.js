import { describe, expect, it, vi } from "vitest";
import { planNonogram, textToPicture } from "./nonogram.js";

// A number or letter is drawn on the browser's canvas: here, a fixed picture.
const SEVEN = ["#######", "......#", ".....#.", "....#..", "...#...", "...#...", "...#..."].join("\n");
vi.mock("./raster.js", () => ({ rasterize: (_text, rows, cols) => textToPicture(SEVEN, rows, cols) }));
import { nonogramCard } from "./phone.js";

// A cross: line logic alone can't tell it from its mirror, so squares are given.
const drawing = ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"].join("\n");
const drawn = { source: "draw", drawing, rows: 5, cols: 5, seed: 1 };

describe("nonogram phone card", () => {
  it("shows the empty grid with its clues, left to right", () => {
    const card = nonogramCard({ source: "draw", drawing: SEVEN, rows: 7, cols: 7, showGiven: false }, "en");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Picture puzzle");
    const grid = card.b.find((b) => b.g);
    expect(grid).toMatchObject({ tap: "fill", ltr: 1, box: [5, 5] });
    expect(grid.g).toHaveLength(7);
    grid.g.forEach((row) => expect(row).toEqual(Array(7).fill("")));
    expect(grid.side[0]).toBe("7");
    expect(grid.side[1]).toBe("1");
    expect(grid.top[0]).toBe("1");
    expect(grid.top[3]).toBe("1\n3");
    // A drawn picture has no code to type.
    expect(card.b.some((b) => b.fill != null)).toBe(false);
  });

  it("prints the squares the paper gives", () => {
    const plan = planNonogram(textToPicture(drawing, 5, 5), { seed: 1 });
    expect(plan.given.length).toBeGreaterThan(0);
    const grid = nonogramCard(drawn, "en").b.find((b) => b.g).g;
    const marked = grid.flatMap((row, r) => row.map((v, c) => (v ? [r, c, v] : null))).filter(Boolean);
    expect(marked).toHaveLength(plan.given.length);
    for (const [r, c, v] of marked) expect(v).toBe(drawing.split("\n")[r][c] === "#" ? "#" : "×");
    const hidden = nonogramCard({ ...drawn, showGiven: false }, "en").b.find((b) => b.g).g;
    expect(hidden.flat().every((v) => v === "")).toBe(true);
  });

  it("asks for the code when the picture is a number or letter", () => {
    const card = nonogramCard({ cols: 12 }, "en");
    const grid = card.b.find((b) => b.g);
    expect(grid.g).toHaveLength(14);
    expect(grid.g[0]).toHaveLength(12);
    expect(card.b.at(-1)).toEqual({ fill: "The code:", f: [3] });
  });

  it("too wide for a phone, draws the characters one under another in a narrow grid", () => {
    const card = nonogramCard({ text: "4 72" }, "en"); // 26 columns on paper
    const grid = card.b.find((b) => b.g);
    expect(grid.g[0].length).toBeLessThanOrEqual(9); // empty columns at the sides left out
    expect(grid.top.every((t) => t !== "0")).toBe(true);
    expect(grid.g).toHaveLength(3 * 11 + 2); // a character's rows, an empty row between
    expect(grid.side).toHaveLength(35);
    expect(grid.side[11]).toBe("0"); // the row between the first two
    expect(card.b.some((b) => b.p === "On the phone the characters are one under another: read them from top to bottom.")).toBe(true);
    expect(card.b.at(-1)).toEqual({ fill: "The code:", f: [3] });
    // As wide as fits: kept as on paper, without the note.
    const narrow = nonogramCard({ text: "472", cols: 12 }, "en");
    expect(narrow.b.find((b) => b.g).g[0]).toHaveLength(12);
    expect(narrow.b.filter((b) => b.p)).toHaveLength(1);
    // A drawing stays as drawn.
    expect(nonogramCard({ source: "draw", drawing: SEVEN, rows: 7, cols: 20 }, "en").b.find((b) => b.g).g[0]).toHaveLength(20);
  });

  it("reads right to left in Hebrew, the grid and digits still left to right", () => {
    const card = nonogramCard({ text: "472" }, "he");
    expect(card.d).toBe("rtl");
    expect(card.b[0].h).toBe("תשבץ ציור");
    expect(card.b.find((b) => b.g).ltr).toBe(1);
    expect(card.b.at(-1)).toEqual({ fill: "הקוד:", f: [3], ltr: 1 });
    expect(nonogramCard({ text: "אב" }, "he").b.at(-1)).toEqual({ fill: "הקוד:", f: [2] });
  });

  it("speaks Spanish left to right, a box for each letter of a Spanish word", () => {
    const card = nonogramCard({ text: "AÑO" }, "es");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Dibujo oculto");
    expect(card.b.at(-1)).toEqual({ fill: "El código:", f: [3] });
  });

  it("never holds the picture or the code", () => {
    const json = JSON.stringify(nonogramCard({ text: "472" }, "en"));
    expect(json).not.toContain("472");
    const grid = nonogramCard({ ...drawn, showGiven: false }, "en").b.find((b) => b.g).g;
    expect(JSON.stringify(grid)).not.toContain("#");
  });

  it("is null when the picture is empty", () => {
    expect(nonogramCard({ source: "draw", drawing: "" }, "en")).toBeNull();
    expect(nonogramCard({ source: "draw", drawing: "...\n...\n..." }, "he")).toBeNull();
  });
});
