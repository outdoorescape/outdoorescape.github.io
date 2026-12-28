import { describe, expect, it } from "vitest";
import { routeDefaults } from "./defaults.js";
import {
  angleDiff, cardPoint, compassPoint, distanceM, formatLatLon, initialBearing, maskDigits,
  normalizeDeg, parseCoordinate, parseLatLon, planRoute, stepsFor, toMagnetic,
} from "./geo.js";

// One degree of latitude on the mean-radius sphere.
const DEG_M = (6371008.8 * Math.PI) / 180;

describe("distance and bearing", () => {
  it("measures a due-north leg", () => {
    const a = { lat: 29.79, lon: 34.99 };
    const b = { lat: 29.8, lon: 34.99 };
    expect(initialBearing(a, b)).toBeCloseTo(0, 6);
    expect(distanceM(a, b)).toBeCloseTo(0.01 * DEG_M, 3);
  });

  it("measures a due-south and a due-east leg on the equator", () => {
    expect(initialBearing({ lat: 1, lon: 10 }, { lat: 0, lon: 10 })).toBeCloseTo(180, 6);
    const a = { lat: 0, lon: 0 };
    const b = { lat: 0, lon: 1 };
    expect(initialBearing(a, b)).toBeCloseTo(90, 6);
    expect(distanceM(a, b)).toBeCloseTo(DEG_M, 3);
  });

  it("shrinks an east-west leg by cos(latitude) at Timna", () => {
    const a = { lat: 29.79, lon: 34.99 };
    const b = { lat: 29.79, lon: 35.0 };
    expect(distanceM(a, b)).toBeCloseTo(0.01 * DEG_M * Math.cos((29.79 * Math.PI) / 180), 0);
    // On a sphere an "eastward" great circle starts a hair north of east.
    expect(initialBearing(a, b)).toBeGreaterThan(89.99);
    expect(initialBearing(a, b)).toBeLessThan(90);
    expect(initialBearing(b, a)).toBeCloseTo(270, 2);
  });

  it("gives a known long-distance pair (Tel Aviv to Eilat)", () => {
    const tlv = { lat: 32.0853, lon: 34.7818 };
    const eilat = { lat: 29.5577, lon: 34.9519 };
    expect(distanceM(tlv, eilat) / 1000).toBeCloseTo(281.5, 0);
    expect(initialBearing(tlv, eilat)).toBeCloseTo(176.5, 0);
  });

  it("is zero for the same point", () => {
    const p = { lat: 29.79, lon: 34.99 };
    expect(distanceM(p, p)).toBe(0);
  });
});

describe("angles", () => {
  it("normalises and differences", () => {
    expect(normalizeDeg(-10)).toBe(350);
    expect(normalizeDeg(720)).toBe(0);
    expect(angleDiff(350, 10)).toBe(20);
    expect(angleDiff(10, 350)).toBe(-20);
    expect(angleDiff(0, 180)).toBe(180);
  });

  it("converts true to magnetic with an east declination", () => {
    expect(toMagnetic(90, 4.5)).toBeCloseTo(85.5);
    expect(toMagnetic(2, 4.5)).toBeCloseTo(357.5);
    expect(toMagnetic(358, -3)).toBeCloseTo(1);
  });

  it("names the 16 compass points", () => {
    expect(compassPoint(0)).toBe("N");
    expect(compassPoint(359)).toBe("N");
    expect(compassPoint(247.5)).toBe("WSW");
    expect(compassPoint(45, "he")).toBe("צפון-מזרח");
    expect(compassPoint(247.5, "es")).toBe("OSO");
    expect(compassPoint(315, "es")).toBe("NO");
    expect(compassPoint(11.2)).toBe("N");
    expect(compassPoint(11.3)).toBe("NNE");
  });

  it("counts steps", () => {
    expect(stepsFor(70, 70)).toBe(100);
    expect(stepsFor(100, 70)).toBe(143);
    expect(stepsFor(100, 0)).toBe(0);
  });
});

describe("parsing coordinates", () => {
  it("reads decimal degrees", () => {
    expect(parseLatLon("29.79123, 34.98765")).toEqual({ lat: 29.79123, lon: 34.98765 });
    expect(parseLatLon("29.79 34.99")).toEqual({ lat: 29.79, lon: 34.99 });
    expect(parseLatLon("-33.9, -70.6")).toEqual({ lat: -33.9, lon: -70.6 });
  });

  it("reads degrees and minutes, hemisphere letters before or after", () => {
    const a = parseLatLon("29°47.474'N 34°59.259'E");
    expect(a.lat).toBeCloseTo(29 + 47.474 / 60, 9);
    expect(a.lon).toBeCloseTo(34 + 59.259 / 60, 9);
    expect(parseLatLon("N 29 47.474 E 34 59.259")).toEqual(a);
    expect(parseLatLon("34°59.259'E, 29°47.474'N")).toEqual(a);
    const s = parseLatLon("S 33°54.000' W 070°36.000'");
    expect(s.lat).toBeCloseTo(-33.9, 9);
    expect(s.lon).toBeCloseTo(-70.6, 9);
  });

  it("reads degrees, minutes and seconds", () => {
    expect(parseCoordinate("29°47'30\"N").value).toBeCloseTo(29 + 47 / 60 + 30 / 3600, 9);
  });

  it("rejects nonsense and out-of-range values", () => {
    expect(parseLatLon("")).toBeNull();
    expect(parseLatLon("hello")).toBeNull();
    expect(parseLatLon("29.79")).toBeNull();
    expect(parseLatLon("95, 34")).toBeNull();
    expect(parseLatLon("29°75'N 34°10'E")).toBeNull();
    expect(parseLatLon("29.7E 34.9N 1")).toBeNull();
  });

  it("formats and reads back", () => {
    const p = { lat: 29.791234, lon: 34.987654 };
    expect(formatLatLon(p)).toBe("29.79123, 34.98765");
    const dm = formatLatLon(p, "dm");
    expect(dm).toBe("N 29°47.474' E 034°59.259'");
    const back = parseLatLon(dm);
    expect(back.lat).toBeCloseTo(p.lat, 5);
    expect(back.lon).toBeCloseTo(p.lon, 5);
    expect(formatLatLon({ lat: -1.5, lon: -0.25 }, "dm")).toBe("S 01°30.000' W 000°15.000'");
  });
});

describe("maskDigits", () => {
  it("replaces chosen digits with letters in reading order", () => {
    const { parts, letters } = maskDigits("29.79, 34.98", [5, 1, 3]);
    expect(parts.map((p) => p.letter || p.ch).join("")).toBe("2A.7B, 3C.98");
    expect(letters).toEqual([
      { letter: "A", digit: "9", ordinal: 1 },
      { letter: "B", digit: "9", ordinal: 3 },
      { letter: "C", digit: "4", ordinal: 5 },
    ]);
  });

  it("ignores ordinals past the last digit", () => {
    expect(maskDigits("12", [7]).letters).toEqual([]);
  });
});

describe("planRoute", () => {
  it("chains legs from the previous destination", () => {
    const plan = planRoute({
      declination: 4.5,
      stepCm: 70,
      legs: [
        { from: "Start", to: "Well", fromCoord: "29.79, 34.99", toCoord: "29.791, 34.99" },
        { to: "Arch", toCoord: "29.791, 34.991" },
        { from: "Arch", to: "Pillars", mode: "manual", bearing: "200", distance: "140" },
      ],
    });
    expect(plan.problems).toEqual([]);
    const [l1, l2, l3] = plan.legs;
    expect(l1.bearing).toBeCloseTo(0, 6);
    expect(l1.magnetic).toBeCloseTo(355.5, 6);
    expect(l1.distance).toBeCloseTo(0.001 * DEG_M, 3);
    expect(l2.from).toBe("Well");
    expect(l2.a).toEqual({ lat: 29.791, lon: 34.99 });
    expect(l2.bearing).toBeCloseTo(90, 0);
    expect(l3.bearing).toBe(200);
    expect(l3.steps).toBe(200);
  });

  it("reports bad input per leg", () => {
    const plan = planRoute({
      legs: [
        { to: "A", toCoord: "29.79, 34.99" },
        { to: "B", toCoord: "north" },
        { mode: "manual", bearing: "400", distance: "-1" },
      ],
    });
    expect(plan.problems.map((p) => `${p.code}:${p.n}`)).toEqual([
      "route-no-from:1", "route-bad-to:2", "route-bad-bearing:3", "route-bad-distance:3",
    ]);
    expect(planRoute({ legs: [] }).problems[0].code).toBe("route-no-legs");
  });
});

describe("Spanish", () => {
  it("names card points in Spanish with the dial's English letters when they differ", () => {
    expect(cardPoint(270, "es")).toBe("O · W");
    expect(cardPoint(90, "es")).toBe("E");
    expect(cardPoint(90, "en")).toBe("E");
  });

  it("plans the Spanish sample route without errors", () => {
    const plan = planRoute(routeDefaults("es"));
    expect(plan.problems).toEqual([]);
    expect(plan.legs.map((l) => l.to)).toEqual(["Roca tortuga", "La acacia", "El tesoro"]);
  });
});
