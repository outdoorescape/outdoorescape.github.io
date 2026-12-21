import { describe, expect, it } from "vitest";
import { closeGaps, dotsOn, largestPart, maskFrom, planDots, simplify, traceOutline } from "./dots.js";

// A w × h RGBA image with the pixels where on(x, y) is true painted in.
function image(w, h, on) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) data[(y * w + x) * 4 + 3] = 255;
  return data;
}
const square = (x, y) => x >= 10 && x < 30 && y >= 10 && y < 30;
const ring = (x, y) => Math.hypot(x - 30, y - 30) < 20;

describe("traceOutline", () => {
  it("walks round a square's edge once, clockwise from the top left", () => {
    const mask = maskFrom(image(40, 40, square), 40, 40);
    const out = traceOutline(mask, 40, 40);
    expect(out[0]).toEqual([10, 10]);
    expect(out[1]).toEqual([11, 10]);
    expect(out).toHaveLength(4 * 19);
    expect(new Set(out.map((p) => p.join())).size).toBe(out.length);
    expect(out.every(([x, y]) => x === 10 || x === 29 || y === 10 || y === 29)).toBe(true);
  });

  it("goes round an L shape's inner corner", () => {
    const L = (x, y) => (x >= 5 && x < 10 && y >= 5 && y < 20) || (x >= 5 && x < 20 && y >= 15 && y < 20);
    const out = traceOutline(maskFrom(image(25, 25, L), 25, 25), 25, 25);
    expect(out.some(([x, y]) => x === 9 && y === 10)).toBe(true);
    expect(out.some(([x, y]) => x === 19 && y === 17)).toBe(true);
  });

  it("gives nothing for an empty picture", () => {
    expect(traceOutline(new Uint8Array(100), 10, 10)).toEqual([]);
  });
});

describe("largestPart", () => {
  it("keeps only the biggest shape", () => {
    const two = (x, y) => square(x, y) || (x < 3 && y < 3);
    const mask = largestPart(maskFrom(image(40, 40, two), 40, 40), 40, 40);
    expect(mask[0]).toBe(0);
    expect(mask[15 * 40 + 15]).toBe(1);
  });
});

describe("simplify and dotsOn", () => {
  it("cuts a square's outline to its four corners", () => {
    const out = traceOutline(maskFrom(image(40, 40, square), 40, 40), 40, 40);
    const corners = simplify(out, 1).map((p) => p.join()).sort();
    expect(corners).toEqual(["10,10", "10,29", "29,10", "29,29"]);
  });

  it("puts exactly n dots on an outline, in its order", () => {
    const out = traceOutline(maskFrom(image(60, 60, ring), 60, 60), 60, 60);
    for (const n of [6, 10, 18, 28]) {
      const dots = dotsOn(out, n);
      expect(dots).toHaveLength(n);
      const at = dots.map((d) => out.indexOf(d));
      expect(at.every((i) => i >= 0)).toBe(true);
      // Still round the loop in one direction: one wrap at most.
      const drops = at.filter((v, k) => k && v < at[k - 1]).length;
      expect(drops).toBeLessThanOrEqual(1);
    }
  });
});

describe("planDots", () => {
  it("numbers the dots clockwise from the top, with numbers outside the shape", () => {
    const plan = planDots(image(60, 60, ring), 60, 60, { level: "easy" });
    expect(plan.problems).toEqual([]);
    expect(plan.dots).toHaveLength(14);
    expect(plan.dots[0].n).toBe(1);
    const topY = Math.min(...plan.dots.map((d) => d.y));
    expect(plan.dots[0].y).toBe(topY);
    // Clockwise on the page: the second dot is to the right of the first.
    expect(plan.dots[1].x).toBeGreaterThan(plan.dots[0].x);
    for (const d of plan.dots) expect(Math.hypot(d.lx - 30, d.ly - 30)).toBeGreaterThan(Math.hypot(d.x - 30, d.y - 30));
  });

  it("says when there is no picture to draw", () => {
    expect(planDots(image(20, 20, () => false), 20, 20).problems[0].code).toBe("dt-no-picture");
  });
});

describe("closeGaps", () => {
  it("fills a narrow gap and keeps a wide shape's size", () => {
    const two = (x, y) => (x >= 5 && x < 15 && y >= 5 && y < 25) || (x >= 17 && x < 27 && y >= 5 && y < 25);
    const mask = maskFrom(image(32, 32, two), 32, 32);
    const closed = closeGaps(mask, 32, 32, 2);
    expect(closed[15 * 32 + 16]).toBe(1);
    expect(closed[15 * 32 + 3]).toBe(0);
    expect(closed[15 * 32 + 5]).toBe(1);
  });
});

describe("planDrawingDots", () => {
  it("puts exactly the level's dots on every drawing, corners first, numbers outside", async () => {
    const { DRAWINGS } = await import("../pictures/drawings.js");
    const { insideOutline, planDrawingDots } = await import("./dots.js");
    for (const [id, drawing] of Object.entries(DRAWINGS))
      for (const level of ["easy", "medium", "hard"]) {
        const plan = planDrawingDots(drawing, { level });
        expect(plan.problems, id).toEqual([]);
        expect(plan.dots.length, `${id} ${level}`).toBe({ easy: 14, medium: 20, hard: 30 }[level]);
        for (const d of plan.dots) expect(insideOutline([d.lx, d.ly], drawing.outline), `${id} ${d.n}`).toBe(false);
      }
  });

  it("keeps a drawing's sharpest corners as dots", async () => {
    const { DRAWINGS } = await import("../pictures/drawings.js");
    const { planDrawingDots } = await import("./dots.js");
    const plan = planDrawingDots(DRAWINGS.tent, { level: "easy" });
    const at = (x, y) => plan.dots.some((d) => Math.abs(d.x - x) < 0.01 && Math.abs(d.y - y) < 0.01);
    expect(at(50, 10) && at(6, 86)).toBe(true);
    expect(at(90, 82) || at(94, 86)).toBe(true);
    expect(plan.dots[0]).toMatchObject({ x: 50, y: 10, n: 1 });
  });
});
