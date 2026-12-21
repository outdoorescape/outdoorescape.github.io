import { describe, expect, it } from "vitest";
import { cellsFromPixels, hex, palette, planReveal, trim } from "./colourreveal.js";

// A px × px picture: a red square in the top half, a blue one below it, the rest clear.
function picture(px) {
  const data = new Uint8ClampedArray(px * px * 4);
  for (let y = 0; y < px; y++)
    for (let x = 0; x < px; x++) {
      const i = (y * px + x) * 4;
      if (x >= px / 4 && x < (3 * px) / 4 && y >= px / 4 && y < px / 2) data.set([220, 30, 30, 255], i);
      if (x >= px / 4 && x < (3 * px) / 4 && y >= px / 2 && y < (3 * px) / 4) data.set([30, 30, 220, 255], i);
    }
  return data;
}

describe("colour and reveal", () => {
  it("averages the picture into cells", () => {
    const cells = cellsFromPixels(picture(80), 80, 8);
    expect(cells).toHaveLength(64);
    expect(cells.filter((c) => c.on)).toHaveLength(16);
    expect(cells[2 * 8 + 3]).toMatchObject({ on: true, r: 220, b: 30 });
    expect(cells[0].on).toBe(false);
  });

  it("cuts the grid to the picture, with a cell of margin", () => {
    const cut = trim(cellsFromPixels(picture(80), 80, 8), 8);
    expect([cut.cols, cut.rows]).toEqual([6, 6]);
    expect(cut.cells.filter((c) => c.on)).toHaveLength(16);
  });

  it("finds the picture's colours, the darkest first", () => {
    const p = palette(cellsFromPixels(picture(80), 80, 8), 4);
    expect(p.palette).toHaveLength(2);
    expect(p.palette.map(hex)).toEqual(["#1e1edc", "#dc1e1e"]);
  });

  it("marks the cells to colour with ● and the rest with other shapes", () => {
    const plan = planReveal(cellsFromPixels(picture(80), 80, 8), 8, { mode: "shapes" });
    plan.marks.forEach((m, i) => expect(m === "●").toBe(plan.on[i]));
  });

  it("numbers each cell by its colour", () => {
    const plan = planReveal(cellsFromPixels(picture(80), 80, 8), 8, { mode: "numbers" });
    const used = new Set(plan.numbers.filter(Boolean));
    expect([...used].sort()).toEqual([1, 2]);
    plan.numbers.forEach((k, i) => expect(k != null).toBe(plan.on[i]));
  });

  it("says when there's no picture to colour", () => {
    const empty = cellsFromPixels(new Uint8ClampedArray(40 * 40 * 4), 40, 4);
    expect(planReveal(empty, 4).problems[0].code).toBe("cr-no-picture");
  });
});
