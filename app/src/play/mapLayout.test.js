import { describe, expect, it } from "vitest";
import { legPath, pointAt, sceneryKinds, trailLayout } from "./mapLayout.js";

const inside = (m, p) => p.x > 0 && p.x < m.width && p.y > 0 && p.y < m.height;

describe("trailLayout", () => {
  it("puts every station and the treasure on the map, inside it", () => {
    for (const n of [1, 3, 6, 11]) {
      const m = trailLayout(n, [], { seed: "g" });
      expect(m.stops).toHaveLength(n);
      for (const p of [...m.stops, m.chest]) expect(inside(m, p)).toBe(true);
      for (const s of m.samples) expect(inside(m, s)).toBe(true);
      expect(m.path.startsWith(`M${m.stops[0].x} ${m.stops[0].y}`)).toBe(true);
      expect(m.path.endsWith(`${m.chest.x} ${m.chest.y}`)).toBe(true);
    }
  });

  it("starts on the right in Hebrew, on the left in English", () => {
    const he = trailLayout(3, [], { rtl: true });
    const en = trailLayout(3);
    expect(he.stops[0].x).toBeGreaterThan(he.stops[1].x);
    expect(en.stops[0].x).toBeLessThan(en.stops[1].x);
    expect(he.compass.x).toBeLessThan(he.width / 2);
    expect(en.compass.x).toBeGreaterThan(en.width / 2);
  });

  it("goes back and forth: the next row comes back under the end of the last", () => {
    const m = trailLayout(5);
    expect(m.stops[3].y).toBeGreaterThan(m.stops[2].y + 50);
    expect(Math.abs(m.stops[3].x - m.stops[2].x)).toBeLessThan(20);
  });

  it("measures the trail: each stop further along, the chest at the end", () => {
    const m = trailLayout(7, [], { seed: "x" });
    expect(m.cum).toHaveLength(8);
    for (let k = 1; k < m.cum.length; k++) expect(m.cum[k]).toBeGreaterThan(m.cum[k - 1]);
    expect(m.cum[7]).toBe(m.total);
    m.mains.forEach((i, k) => {
      const p = pointAt(m, m.cum[k]);
      expect(p.x).toBeCloseTo(m.stops[i].x, 0);
      expect(p.y).toBeCloseTo(m.stops[i].y, 0);
    });
    expect(pointAt(m, m.total + 50)).toEqual({ x: m.chest.x, y: m.chest.y });
    expect(pointAt(m, -1)).toEqual({ x: m.stops[0].x, y: m.stops[0].y });
  });

  it("hangs warm-ups under the main station before them; at the top under the first", () => {
    const m = trailLayout(5, [1, 2]);
    expect(m.mains).toEqual([0, 3, 4]);
    expect(m.twigs.map((t) => t.i)).toEqual([1, 2]);
    expect(m.stops[1].y).toBe(m.stops[0].y + 62);
    expect(m.stops[2].y).toBe(m.stops[0].y + 62);
    expect(m.stops[2].x).not.toBe(m.stops[1].x);
    expect(m.cum).toHaveLength(4);
    const first = trailLayout(3, [0]);
    expect(first.stops[0].y).toBe(first.stops[1].y + 62);
    for (const p of first.stops) expect(inside(first, p)).toBe(true);
    for (const p of m.stops) expect(inside(m, p)).toBe(true);
  });

  it("draws the same map for the same game, and scenery from its theme, clear of the stops", () => {
    const a = trailLayout(6, [2], { seed: "game-1", theme: "coast" });
    const b = trailLayout(6, [2], { seed: "game-1", theme: "coast" });
    expect(a).toEqual(b);
    expect(trailLayout(6, [2], { seed: "game-2", theme: "coast" }).path).not.toBe(a.path);
    expect(a.scenery.length).toBeGreaterThan(0);
    expect(a.scenery.length).toBeLessThanOrEqual(10);
    for (const d of a.scenery) {
      expect(sceneryKinds("coast")).toContain(d.kind);
      for (const p of [...a.stops, a.chest]) expect(Math.hypot(p.x - d.x, p.y - d.y)).toBeGreaterThan(30);
    }
    expect(sceneryKinds("no-such-theme")).toEqual(sceneryKinds("sandstone"));
  });
});

describe("legPath", () => {
  it("follows the trail from one stop to the next", () => {
    const map = trailLayout(4, [], { seed: "x" });
    const d = legPath(map, map.cum[1], map.cum[2]);
    const pts = [...d.matchAll(/[ML]([\d.-]+) ([\d.-]+)/g)].map((m) => ({ x: +m[1], y: +m[2] }));
    const a = map.stops[map.mains[1]];
    const b = map.stops[map.mains[2]];
    expect(Math.hypot(pts[0].x - a.x, pts[0].y - a.y)).toBeLessThan(1);
    expect(Math.hypot(pts.at(-1).x - b.x, pts.at(-1).y - b.y)).toBeLessThan(1);
    expect(pts.length).toBeGreaterThan(3);
  });

  it("leads to the chest after the last stop, and is empty for nothing", () => {
    const map = trailLayout(3, [], { seed: "x" });
    const d = legPath(map, map.cum[2], map.cum[3]);
    const end = [...d.matchAll(/[ML]([\d.-]+) ([\d.-]+)/g)].at(-1);
    expect(Math.hypot(+end[1] - map.chest.x, +end[2] - map.chest.y)).toBeLessThan(1);
    expect(legPath(map, 10, 10)).toBe("");
  });
});
