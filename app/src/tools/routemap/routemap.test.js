import { describe, expect, it } from "vitest";
import { cleanPoints, nearestPoint, routeLength, routeMarks, routePath } from "./routemap.js";

describe("cleanPoints", () => {
  it("drops broken points and keeps the rest inside the map", () => {
    expect(cleanPoints([{ x: 0.5, y: 0.5 }, null, { x: "a", y: 1 }, { x: 1.4, y: -1 }])).toEqual([
      { x: 0.5, y: 0.5 },
      { x: 1, y: 0 },
    ]);
    expect(cleanPoints(undefined)).toEqual([]);
  });
});

describe("routePath", () => {
  const pts = [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 0 }];
  it("draws straight legs in mm", () => {
    expect(routePath(pts, 100, 50)).toBe("M0,0 L50,25 L100,0");
  });
  it("draws a smooth curve through every point", () => {
    const d = routePath(pts, 100, 50, true);
    expect(d.startsWith("M0,0 C")).toBe(true);
    expect(d.match(/C/g)).toHaveLength(2);
    expect(d).toContain(" 50,25 C");
    expect(d.endsWith(" 100,0")).toBe(true);
  });
  it("needs two points", () => {
    expect(routePath([{ x: 0.2, y: 0.2 }], 100, 100)).toBe("");
  });
});

describe("routeMarks", () => {
  it("marks the start, numbers the stops and ends with the ✗", () => {
    const marks = routeMarks([{ x: 0, y: 0 }, { x: 0.2, y: 0 }, { x: 0.4, y: 0 }, { x: 1, y: 1 }]);
    expect(marks.map((m) => m.kind)).toEqual(["start", "stop", "stop", "end"]);
    expect(marks.map((m) => m.n)).toEqual([0, 1, 2, 3]);
    expect(routeMarks([{ x: 0.5, y: 0.5 }])[0].kind).toBe("end");
  });
});

describe("nearestPoint", () => {
  it("finds the point under the pointer, or none", () => {
    const pts = [{ x: 0.1, y: 0.1 }, { x: 0.5, y: 0.5 }, { x: 0.52, y: 0.5 }];
    expect(nearestPoint(pts, 0.505, 0.5)).toBe(1);
    expect(nearestPoint(pts, 0.525, 0.5)).toBe(2);
    expect(nearestPoint(pts, 0.9, 0.9)).toBe(-1);
  });
});

describe("routeLength", () => {
  it("adds up the legs", () => {
    expect(routeLength([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }], 30, 40)).toBeCloseTo(70);
  });
});
