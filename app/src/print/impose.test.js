import { describe, expect, it } from "vitest";
import { planImposition } from "./impose.js";

describe("planImposition", () => {
  it("puts two A5 portrait sheets side by side on A4 landscape", () => {
    const { pages, pageOf } = planImposition(["A5-portrait", "A5-portrait", "A5-portrait"]);
    expect(pages).toHaveLength(2);
    expect(pages[0].page).toBe("A4-landscape");
    expect(pages[0].slots.map((s) => [s.index, s.x, s.y])).toEqual([[0, 0, 0], [1, 148.5, 0]]);
    expect(pages[0].cuts).toEqual([{ x1: 148.5, y1: 0, x2: 148.5, y2: 210 }]);
    expect(pages[1].slots.map((s) => s.index)).toEqual([2]);
    expect(pageOf).toEqual([0, 0, 1]);
  });

  it("stacks A5 landscape sheets and fills A6 sheets four to a page", () => {
    const a5 = planImposition(["A5-landscape", "A5-landscape"]).pages[0];
    expect(a5.page).toBe("A4-portrait");
    expect(a5.slots.map((s) => [s.x, s.y])).toEqual([[0, 0], [0, 148.5]]);
    const a6 = planImposition(Array(4).fill("A6-portrait")).pages;
    expect(a6).toHaveLength(1);
    expect(a6[0].slots.map((s) => [s.x, s.y])).toEqual([[0, 0], [105, 0], [0, 148.5], [105, 148.5]]);
    expect(a6[0].cuts).toHaveLength(2);
    const a6l = planImposition(Array(4).fill("A6-landscape")).pages[0];
    expect(a6l.page).toBe("A4-landscape");
    expect(a6l.slots.at(-1)).toMatchObject({ x: 148.5, y: 105 });
  });

  it("leaves A4 sheets alone and keeps each size on its own pages, in order", () => {
    const { pages, pageOf } = planImposition(["A5-portrait", "A4-portrait", "A6-portrait", "A5-portrait", "A6-portrait"]);
    expect(pageOf).toEqual([0, -1, 1, 0, 1]);
    expect(pages.map((p) => p.first)).toEqual([0, 2]);
    expect(pages[0].slots.map((s) => s.index)).toEqual([0, 3]);
  });

  it("fills rows from the right for right-to-left sheets", () => {
    const { pages } = planImposition(Array(3).fill("A6-portrait"), { rtl: true });
    expect(pages[0].slots.map((s) => [s.x, s.y])).toEqual([[105, 0], [0, 0], [105, 148.5]]);
  });

  it("does nothing without small sheets", () => {
    expect(planImposition(["A4-portrait", "A4-landscape"]).pages).toEqual([]);
  });
});
