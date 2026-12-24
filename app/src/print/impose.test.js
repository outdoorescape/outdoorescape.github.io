import { describe, expect, it } from "vitest";
import { planFor, planImposition } from "./impose.js";

const at = (page) => page.slots.map((s) => [s.index, s.x, s.y, s.rotate]);

describe("planImposition", () => {
  it("prints everything on A4 portrait, turning A5 portrait sheets into the halves", () => {
    const { pages, pageOf } = planImposition(["A5-portrait", "A5-portrait", "A5-portrait"]);
    expect(pages).toHaveLength(2);
    expect(pages.every((p) => p.page === "A4-portrait")).toBe(true);
    expect(at(pages[0])).toEqual([[0, 0, 0, true], [1, 0, 148.5, true]]);
    expect(pages[0].cuts).toEqual([{ x1: 0, y1: 148.5, x2: 210, y2: 148.5 }]);
    expect(pages[1].cuts).toEqual(pages[0].cuts); // one sheet in the top half: still cut it off
    expect(pageOf).toEqual([0, 0, 1]);
  });

  it("stacks A5 landscape sheets as they are and fills A6 sheets four to a page", () => {
    const a5 = planImposition(["A5-landscape", "A5-landscape"]).pages[0];
    expect(at(a5)).toEqual([[0, 0, 0, false], [1, 0, 148.5, false]]);
    const a6 = planImposition(Array(4).fill("A6-portrait")).pages;
    expect(a6).toHaveLength(1);
    expect(at(a6[0])).toEqual([[0, 0, 0, false], [1, 105, 0, false], [2, 0, 148.5, false], [3, 105, 148.5, false]]);
    expect(a6[0].cuts).toHaveLength(3); // between the halves, and down each half
    const a6l = planImposition(Array(4).fill("A6-landscape")).pages;
    expect(a6l).toHaveLength(1);
    expect(a6l[0].slots.every((s) => s.rotate && s.w === 105 && s.h === 148.5)).toBe(true);
  });

  it("puts two A6s and an A5 on one page", () => {
    const { pages, pageOf } = planImposition(["A6-landscape", "A5-landscape", "A6-landscape"]);
    expect(pages).toHaveLength(1);
    expect(pageOf).toEqual([0, 0, 0]);
    expect(at(pages[0])).toEqual([[0, 0, 0, true], [1, 0, 148.5, false], [2, 105, 0, true]]);
    expect(pages[0].cuts).toEqual([
      { x1: 0, y1: 148.5, x2: 210, y2: 148.5 },
      { x1: 105, y1: 0, x2: 105, y2: 148.5 },
    ]);
  });

  it("turns A4 landscape sheets to print portrait and leaves A4 portrait alone", () => {
    const { pages, pageOf } = planImposition(["A5-portrait", "A4-portrait", "A4-landscape", "A6-portrait", "A5-landscape"]);
    expect(pageOf).toEqual([0, -1, 1, 0, 2]);
    expect(pages.map((p) => p.first)).toEqual([0, 2, 4]);
    expect(at(pages[1])).toEqual([[2, 0, 0, true]]);
    expect(pages[1].cuts).toEqual([]);
  });

  it("fills each half from the right for right-to-left sheets", () => {
    const { pages } = planImposition(Array(3).fill("A6-portrait"), { rtl: true });
    expect(pages[0].slots.map((s) => [s.x, s.y])).toEqual([[105, 0], [0, 0], [105, 148.5]]);
  });

  it("does nothing for A4 portrait sheets", () => {
    expect(planImposition(["A4-portrait", "A4-portrait"]).pages).toEqual([]);
  });

  it("never puts sheets of different groups on one page", () => {
    const { pages, pageOf } = planImposition(["A6-portrait", "A6-portrait", "A6-portrait"], { groups: ["puzzle", "key", "puzzle"] });
    expect(pageOf).toEqual([0, 1, 0]);
    expect(pages.map((p) => p.group)).toEqual(["puzzle", "key"]);
  });
});

describe("planFor", () => {
  const sheet = (page, data = {}) => ({ style: { page }, dataset: data, getAttribute: () => "ltr", closest: () => null });
  it("keeps a sheet for transparency film off the paper sheets' pages", () => {
    const { pageOf } = planFor([sheet("A5-portrait"), sheet("A5-portrait", { film: "true" }), sheet("A5-portrait")]);
    expect(pageOf[0]).not.toBe(-1);
    expect(pageOf[0]).toBe(pageOf[2]);
    expect(pageOf[1]).not.toBe(pageOf[0]);
  });
});

describe("the cutting lines on a page built in the studio", () => {
  it("run down the middle only of the half with the A6s, not through the A5", async () => {
    const { buildPage } = await import("./impose.js");
    // Just enough of a document to build a page.
    const el = () => ({ style: {}, classList: { add() {} }, children: [], append(...c) { this.children.push(...c); } });
    globalThis.document = { createElement: el };
    try {
      const { pages } = planImposition(["A6-portrait", "A6-portrait", "A5-portrait"]);
      const page = buildPage(pages[0], [{}, {}, {}], () => {});
      const cuts = page.children.filter((c) => /imposed-cut/.test(c.className)).map((c) => [c.className, c.style]);
      expect(cuts).toEqual([
        ["imposed-cut h", { left: "0mm", top: "148.5mm", width: "210mm" }],
        ["imposed-cut v", { left: "105mm", top: "0mm", height: "148.5mm" }],
      ]);
    } finally {
      delete globalThis.document;
    }
  });
});
