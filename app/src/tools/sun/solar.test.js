import { describe, expect, it } from "vitest";
import { formatTime, julianDay, parseDate, parseTime, solarNoon, sunCoordinates, sunPosition, utcMillis } from "./solar.js";
import { driftPerHour, planSun, shadowInstruction, validWindow } from "./sun.js";
import { angleDiff } from "../route/geo.js";

const TIMNA = { lat: 29.79, lon: 34.99 };
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

// An independent low-precision sun (Astronomical Almanac, via sidereal time
// rather than the equation of time) to check the NOAA path against.
function almanacSun(lat, lon, ms) {
  const n = julianDay(ms) - 2451545;
  const L = 280.46 + 0.9856474 * n;
  const g = rad(357.528 + 0.9856003 * n);
  const lambda = rad(L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g));
  const eps = rad(23.439 - 0.0000004 * n);
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const gmst = 280.46061837 + 360.98564736629 * n;
  const H = rad(gmst + lon) - ra;
  const φ = rad(lat);
  const alt = deg(Math.asin(Math.sin(φ) * Math.sin(dec) + Math.cos(φ) * Math.cos(dec) * Math.cos(H)));
  const az = (deg(Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(φ) - Math.tan(dec) * Math.cos(φ))) + 180 + 360) % 360;
  return { alt, az };
}

describe("time helpers", () => {
  it("parses and formats clock times and dates", () => {
    expect(parseTime("10:05")).toBe(605);
    expect(parseTime("9")).toBe(540);
    expect(parseTime("1430")).toBe(870);
    expect(parseTime("25:00")).toBeNaN();
    expect(formatTime(605)).toBe("10:05");
    expect(formatTime(-10)).toBe("23:50");
    expect(parseDate("2025-02-30")).toBeNull();
    expect(parseDate("2025-06-21")).toEqual({ y: 2025, m: 6, d: 21 });
  });

  it("knows the J2000 epoch", () => {
    expect(julianDay(Date.UTC(2000, 0, 1, 12))).toBe(2451545);
    expect(utcMillis({ y: 2025, m: 6, d: 21 }, 12 * 60, 3)).toBe(Date.UTC(2025, 5, 21, 9));
  });
});

describe("sun coordinates", () => {
  it("has the right declination at the solstices and equinox", () => {
    expect(sunCoordinates(julianDay(Date.UTC(2025, 5, 21, 3))).declination).toBeCloseTo(23.44, 1);
    expect(sunCoordinates(julianDay(Date.UTC(2025, 11, 21, 15))).declination).toBeCloseTo(-23.44, 1);
    expect(Math.abs(sunCoordinates(julianDay(Date.UTC(2025, 2, 20, 9))).declination)).toBeLessThan(0.1);
  });

  it("has the well-known extremes of the equation of time", () => {
    expect(sunCoordinates(julianDay(Date.UTC(2025, 10, 3, 12))).eqTime).toBeCloseTo(16.4, 0);
    expect(sunCoordinates(julianDay(Date.UTC(2025, 1, 11, 12))).eqTime).toBeCloseTo(-14.2, 0);
  });
});

describe("sunPosition", () => {
  it("puts the sun due south at solar noon in the northern hemisphere", () => {
    for (const date of ["2025-02-11", "2025-06-21", "2025-11-03"]) {
      const noon = solarNoon({ ...TIMNA, date, utcOffset: 2 });
      const p = sunPosition({ ...TIMNA, date, time: noon, utcOffset: 2 });
      expect(Math.abs(angleDiff(180, p.azimuth))).toBeLessThan(0.5);
    }
  });

  it("puts solar noon at Timna where the equation of time says", () => {
    // 34.99°E is 4.99° east of the +2 zone's 30°E meridian: about 20 minutes early.
    expect(solarNoon({ ...TIMNA, date: "2025-02-11", utcOffset: 2 })).toBeCloseTo(11 * 60 + 54.2, 0);
    expect(solarNoon({ ...TIMNA, date: "2025-11-03", utcOffset: 2 })).toBeCloseTo(11 * 60 + 23.6, 0);
  });

  it("reaches 90 - latitude ± 23.44° at noon on the solstices", () => {
    const summer = sunPosition({ ...TIMNA, date: "2025-06-21", time: solarNoon({ ...TIMNA, date: "2025-06-21", utcOffset: 3 }), utcOffset: 3 });
    expect(summer.altitude).toBeCloseTo(90 - 29.79 + 23.44, 0);
    const winter = sunPosition({ ...TIMNA, date: "2025-12-21", time: solarNoon({ ...TIMNA, date: "2025-12-21", utcOffset: 2 }), utcOffset: 2 });
    expect(winter.altitude).toBeCloseTo(90 - 29.79 - 23.44, 0);
  });

  it("puts the noon sun to the north south of the tropics' sun", () => {
    const p = sunPosition({ lat: -33.9, lon: 18.4, date: "2025-06-21", time: solarNoon({ lon: 18.4, date: "2025-06-21", utcOffset: 2 }), utcOffset: 2 });
    expect(Math.abs(angleDiff(0, p.azimuth))).toBeLessThan(0.5);
  });

  it("rises close to due east on the equinox", () => {
    // On the equator the sun crosses the horizon at azimuth 90 ± the declination.
    const day = "2025-03-20";
    let t = 5 * 60;
    while (sunPosition({ lat: 0, lon: 0, date: day, time: t, utcOffset: 0 }).altitude < 0) t++;
    expect(sunPosition({ lat: 0, lon: 0, date: day, time: t, utcOffset: 0 }).azimuth).toBeCloseTo(90, 0);
  });

  it("agrees with an independent almanac algorithm within 0.2°", () => {
    for (const [date, time, off] of [["2025-06-21", 7 * 60, 3], ["2025-12-20", 15 * 60 + 30, 2], ["2026-04-01", 10 * 60, 3], ["2026-09-15", 17 * 60, 3]]) {
      const p = sunPosition({ ...TIMNA, date, time, utcOffset: off });
      const day = parseDate(date);
      const ref = almanacSun(TIMNA.lat, TIMNA.lon, utcMillis(day, time, off));
      expect(Math.abs(angleDiff(ref.az, p.azimuth))).toBeLessThan(0.2);
      // Our altitude includes refraction (a few arcminutes this high up).
      expect(Math.abs(p.altitude - ref.alt)).toBeLessThan(0.2);
    }
  });
});

describe("shadowInstruction", () => {
  // Sun in the south-east (135): the shadow points north-west (315).
  it("snaps to plain phrases", () => {
    expect(shadowInstruction(315, 135).kind).toBe("toward-shadow");
    expect(shadowInstruction(320, 135).kind).toBe("toward-shadow");
    expect(shadowInstruction(135, 135).kind).toBe("toward-sun");
    // Walking north-east (45) is 90° right of the shadow, so it falls on your left.
    expect(shadowInstruction(45, 135).kind).toBe("shadow-left");
    expect(shadowInstruction(225, 135).kind).toBe("shadow-right");
  });

  it("gives a turn from the shadow or from the sun otherwise", () => {
    expect(shadowInstruction(0, 135)).toMatchObject({ kind: "shadow-turn", side: "right", angle: 45 });
    expect(shadowInstruction(280, 135)).toMatchObject({ kind: "shadow-turn", side: "left", angle: 35 });
    expect(shadowInstruction(180, 135)).toMatchObject({ kind: "sun-turn", side: "right", angle: 45 });
    expect(shadowInstruction(100, 135)).toMatchObject({ kind: "sun-turn", side: "left", angle: 35 });
  });
});

describe("validWindow and drift", () => {
  it("is narrow around a high summer noon and wide on a winter morning", () => {
    const summerNoon = solarNoon({ ...TIMNA, date: "2025-06-21", utcOffset: 3 });
    const summer = validWindow({ ...TIMNA, date: parseDate("2025-06-21"), minutes: summerNoon, utcOffset: 3 });
    const winter = validWindow({ ...TIMNA, date: parseDate("2025-12-21"), minutes: 9 * 60, utcOffset: 2 });
    expect(summer.end - summer.start).toBeLessThan(40);
    expect(winter.end - winter.start).toBeGreaterThan(120);
    expect(winter.start).toBeLessThan(9 * 60);
    expect(winter.end).toBeGreaterThan(9 * 60);
    expect(driftPerHour({ ...TIMNA, date: parseDate("2025-06-21"), minutes: summerNoon, utcOffset: 3 })).toBeGreaterThan(40);
    expect(driftPerHour({ ...TIMNA, date: parseDate("2025-12-21"), minutes: 9 * 60, utcOffset: 2 })).toBeLessThan(20);
  });

  it("has no window at night", () => {
    expect(validWindow({ ...TIMNA, date: parseDate("2025-12-21"), minutes: 22 * 60, utcOffset: 2 })).toBeNull();
  });
});

describe("planSun", () => {
  const base = { ...TIMNA, date: "2025-12-21", utcOffset: 2 };

  it("words a clue and counts steps", () => {
    const plan = planSun({ ...base, clues: [{ time: "10:00", bearing: "0", distance: "70" }] });
    expect(plan.problems).toEqual([]);
    const [c] = plan.clues;
    // A winter-morning sun in the south-east throws the shadow north-west, so north is right of it.
    expect(c.instruction.kind).toBe("shadow-turn");
    expect(c.instruction.side).toBe("right");
    expect(c.steps).toBe(100);
    expect(c.window.start).toBeLessThan(600);
  });

  it("takes the direction from coordinates", () => {
    const plan = planSun({ ...base, clues: [{ time: "10:00", mode: "coords", fromCoord: "29.79, 34.99", toCoord: "29.791, 34.99" }] });
    expect(plan.clues[0].target).toBeCloseTo(0, 5);
    expect(plan.clues[0].distance).toBeCloseTo(111.2, 0);
  });

  it("flags a set sun, a high sun and a likely wrong UTC offset", () => {
    expect(planSun({ ...base, clues: [{ time: "18:30", bearing: "90" }] }).problems.map((p) => p.code)).toContain("sun-below");
    const summer = planSun({ ...base, date: "2025-06-21", utcOffset: 2, clues: [{ time: "11:40", bearing: "90" }] });
    expect(summer.problems.map((p) => p.code)).toEqual(expect.arrayContaining(["sun-offset-summer", "sun-high", "sun-short-window"]));
    expect(planSun({ ...base, date: "bad", clues: [] }).problems.map((p) => p.code)).toEqual(["sun-bad-date", "sun-no-clues"]);
  });
});
