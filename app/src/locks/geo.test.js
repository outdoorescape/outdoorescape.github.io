import { describe, expect, it } from "vitest";
import { distance, fixSecrets, gridFor, parseLatLon, placeSecrets } from "./geo.js";

const PLACE = { lat: 29.7869, lon: 34.9884, r: 25 }; // Timna-ish
const moved = (p, north, east) => ({
  lat: p.lat + north / 111320,
  lon: p.lon + east / (111320 * Math.cos((p.lat * Math.PI) / 180)),
});

describe("GPS lock", () => {
  it("reads coordinates typed or from maps links", () => {
    expect(parseLatLon("31.7767, 35.2345")).toEqual({ lat: 31.7767, lon: 35.2345 });
    expect(parseLatLon("31.7767 35.2345")).toEqual({ lat: 31.7767, lon: 35.2345 });
    expect(parseLatLon("https://www.google.com/maps/@29.78690,34.98840,17z")).toEqual({ lat: 29.7869, lon: 34.9884 });
    expect(parseLatLon("https://www.openstreetmap.org/?mlat=29.7869&mlon=34.9884#map=18")).toEqual({ lat: 29.7869, lon: 34.9884 });
    expect(parseLatLon("near the acacia")).toBeNull();
    expect(parseLatLon("95.1, 10.2")).toBeNull();
  });

  it("opens anywhere inside the circle and nowhere far outside it", () => {
    const accepted = new Set(placeSecrets(PLACE));
    expect(accepted.size).toBeLessThan(60);
    const grid = gridFor(PLACE);
    const opens = (north, east, accuracy = 5) => fixSecrets({ ...moved(PLACE, north, east), accuracy }, grid).some((k) => accepted.has(k));
    for (let a = 0; a < 360; a += 15) {
      const rad = (a * Math.PI) / 180;
      for (const d of [0, 10, 24]) expect(opens(d * Math.cos(rad), d * Math.sin(rad))).toBe(true);
      // The squares reach a little past the circle, but never twice as far.
      expect(opens(55 * Math.cos(rad), 55 * Math.sin(rad), 0)).toBe(false);
    }
    expect(opens(400, 0, 30)).toBe(false);
  });

  it("opens within 5 m and not a street away", () => {
    const place = { ...PLACE, r: 5 };
    const accepted = new Set(placeSecrets(place));
    const grid = gridFor(place);
    const opens = (north, east, accuracy = 0) => fixSecrets({ ...moved(place, north, east), accuracy }, grid).some((k) => accepted.has(k));
    for (let a = 0; a < 360; a += 30) {
      const rad = (a * Math.PI) / 180;
      for (const d of [0, 2, 4.5]) expect(opens(d * Math.cos(rad), d * Math.sin(rad))).toBe(true);
      expect(opens(25 * Math.cos(rad), 25 * Math.sin(rad))).toBe(false);
    }
  });

  it("tries the phone's own square first and a few more within its error", () => {
    const grid = gridFor(PLACE);
    expect(fixSecrets({ ...PLACE, accuracy: 0 }, grid)).toHaveLength(1);
    const wide = fixSecrets({ ...PLACE, accuracy: 100 }, grid);
    expect(wide.length).toBeLessThanOrEqual(9);
    expect(wide[0]).toBe(fixSecrets({ ...PLACE, accuracy: 0 }, grid)[0]);
  });

  it("measures distances in metres", () => {
    expect(distance(PLACE, moved(PLACE, 30, 40))).toBeCloseTo(50, 0);
  });
});
