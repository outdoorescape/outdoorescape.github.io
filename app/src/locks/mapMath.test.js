import { describe, expect, it } from "vitest";
import { fromWorld, metresPerPixel, toWorld } from "./mapMath.js";

describe("map arithmetic", () => {
  it("puts places where the map tiles have them", () => {
    // Zoom 0 is one 256 px tile: (0, 0) in its middle.
    expect(toWorld({ lat: 0, lon: 0 }, 0)).toEqual({ x: 128, y: 128 });
    // Jerusalem's tile at zoom 15 is 19591/13330 (the usual tile numbering).
    const p = toWorld({ lat: 31.7767, lon: 35.2345 }, 15);
    expect([Math.floor(p.x / 256), Math.floor(p.y / 256)]).toEqual([19591, 13330]);
  });

  it("comes back to the same place", () => {
    for (const at of [{ lat: 29.7869, lon: 34.9884 }, { lat: -33.9, lon: 151.2 }, { lat: 51.5, lon: -0.12 }]) {
      const back = fromWorld(toWorld(at, 17), 17);
      expect(back.lat).toBeCloseTo(at.lat, 6);
      expect(back.lon).toBeCloseTo(at.lon, 6);
    }
  });

  it("knows how big a pixel is", () => {
    expect(metresPerPixel(0, 0)).toBeCloseTo(156543, 0);
    expect(metresPerPixel(60, 18)).toBeCloseTo(0.2986, 3);
  });
});
