import { describe, expect, it } from "vitest";
import { cropDpi, detailCrop, dragCrop, expandCrop, normalizeCrop, planCrops } from "./photoclue.js";

const inside = (c) => c.x >= -1e-9 && c.y >= -1e-9 && c.x + c.w <= 1 + 1e-9 && c.y + c.h <= 1 + 1e-9;

describe("normalizeCrop", () => {
  it("keeps a crop inside the photo", () => {
    const c = normalizeCrop({ x: 0.9, y: -0.2, w: 0.3, h: 0.3 });
    expect(c).toEqual({ x: 0.7, y: 0, w: 0.3, h: 0.3 });
  });

  it("makes a circle crop square in pixels", () => {
    const c = normalizeCrop({ x: 0.1, y: 0.1, w: 0.2, h: 0.5 }, 4000, 2000, "circle");
    expect(c.w * 4000).toBeCloseTo(c.h * 2000);
    expect(c.w).toBeCloseTo(0.2);
    expect(inside(c)).toBe(true);
  });

  it("shrinks a circle that wouldn't fit", () => {
    const c = normalizeCrop({ x: 0, y: 0, w: 1, h: 1 }, 4000, 2000, "circle");
    expect(c.w * 4000).toBeCloseTo(2000);
    expect(c.h).toBeCloseTo(1);
  });
});

describe("expandCrop", () => {
  it("grows about the centre and keeps the shape", () => {
    const c = expandCrop({ x: 0.4, y: 0.4, w: 0.1, h: 0.2 }, 2);
    expect(c.w).toBeCloseTo(0.2);
    expect(c.h).toBeCloseTo(0.4);
    expect(c.x + c.w / 2).toBeCloseTo(0.45);
  });

  it("moves back inside the photo near an edge and never outgrows it", () => {
    const c = expandCrop({ x: 0.9, y: 0, w: 0.1, h: 0.1 }, 50);
    expect(c.w).toBeCloseTo(1);
    expect(inside(c)).toBe(true);
    const d = expandCrop({ x: 0.85, y: 0.05, w: 0.1, h: 0.1 }, 3);
    expect(inside(d)).toBe(true);
    expect(d.w).toBeCloseTo(0.3);
  });
});

describe("planCrops", () => {
  it("returns the detail then ever wider hints, each containing the last", () => {
    const { crops, problems } = planCrops({ crop: { x: 0.3, y: 0.6, w: 0.08, h: 0.06 }, hints: 3 });
    expect(problems).toEqual([]);
    expect(crops).toHaveLength(4);
    for (let i = 1; i < crops.length; i++) {
      const [a, b] = [crops[i - 1], crops[i]];
      expect(b.w).toBeGreaterThan(a.w);
      expect(b.x).toBeLessThanOrEqual(a.x + 1e-9);
      expect(b.x + b.w).toBeGreaterThanOrEqual(a.x + a.w - 1e-9);
      expect(inside(b)).toBe(true);
    }
    // The last hint shows most of the photo.
    expect(crops[3].w).toBeCloseTo(0.08 * Math.min(1 / 0.08, 1 / 0.06) * 0.85);
  });

  it("warns when the detail is already most of the photo", () => {
    const { problems } = planCrops({ crop: { x: 0, y: 0, w: 0.8, h: 0.8 }, hints: 2 });
    expect(problems.map((p) => p.code)).toContain("pc-crop-large");
  });
});

describe("dragCrop", () => {
  const c = { x: 0.2, y: 0.2, w: 0.2, h: 0.2 };
  it("moves without leaving the photo", () => {
    expect(dragCrop(c, "move", 0.9, 0)).toMatchObject({ x: 0.8, y: 0.2 });
  });
  it("resizes from a corner, keeping the opposite corner", () => {
    const r = dragCrop(c, "nw", -0.1, 0.05);
    expect(r.x).toBeCloseTo(0.1);
    expect(r.y).toBeCloseTo(0.25);
    expect(r.x + r.w).toBeCloseTo(0.4);
    expect(r.y + r.h).toBeCloseTo(0.4);
  });
  it("stays square in pixels when asked", () => {
    const r = dragCrop({ x: 0.1, y: 0.1, w: 0.1, h: 0.2 }, "se", 0, 0.2, 2);
    expect(r.w * 2).toBeCloseTo(r.h);
    expect(r.h).toBeCloseTo(0.4);
  });
});

describe("cropDpi", () => {
  it("relates the crop's pixels to its printed width", () => {
    expect(cropDpi({ w: 0.25 }, 4000, 25.4 * 10)).toBeCloseTo(100);
  });
});

describe("detailCrop", () => {
  it("finds the busy part of a plain photo, square in pixels", () => {
    const w = 120;
    const h = 80;
    const gray = new Float64Array(w * h).fill(128);
    // A chequered patch at the bottom right.
    for (let y = 50; y < 74; y++) for (let x = 85; x < 109; x++) gray[y * w + x] = (x + y) % 2 ? 0 : 255;
    const c = detailCrop(gray, w, h, 0.3);
    expect(c.w * w).toBeCloseTo(24);
    expect(c.h * h).toBeCloseTo(24);
    expect(c.x * w).toBeGreaterThan(75);
    expect(c.y * h).toBeGreaterThan(40);
    expect(inside(c)).toBe(true);
  });

  it("takes the middle of a photo with no detail at all", () => {
    const c = detailCrop(new Float64Array(100 * 100).fill(50), 100, 100, 0.2);
    expect(c.x).toBeCloseTo(0.4);
    expect(c.y).toBeCloseTo(0.4);
  });
});
