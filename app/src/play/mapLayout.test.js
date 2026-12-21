import { describe, expect, it } from "vitest";
import { mapLayout } from "./mapLayout.js";

describe("mapLayout", () => {
  it("puts every station and the treasure on the map, inside it", () => {
    const m = mapLayout(6);
    expect(m.stops).toHaveLength(7);
    for (const p of m.stops) {
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(m.width);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(m.height);
    }
    expect(m.path.startsWith(`M${m.stops[0].x} ${m.stops[0].y}`)).toBe(true);
    expect(m.path.endsWith(`${m.stops[6].x} ${m.stops[6].y}`)).toBe(true);
  });

  it("goes back and forth: the second row starts under the end of the first", () => {
    const m = mapLayout(7, { perRow: 4 });
    expect(m.stops[4].x).toBeCloseTo(m.stops[3].x);
    expect(m.stops[4].y).toBeGreaterThan(m.stops[3].y);
    expect(m.stops[7].x).toBeCloseTo(m.stops[0].x);
  });

  it("starts on the right in Hebrew", () => {
    const he = mapLayout(3, { rtl: true });
    const en = mapLayout(3);
    expect(he.stops[0].x).toBeGreaterThan(he.stops[1].x);
    expect(en.stops[0].x).toBeLessThan(en.stops[1].x);
    expect(he.stops[0].x).toBeCloseTo(en.width - en.stops[0].x);
  });
});
