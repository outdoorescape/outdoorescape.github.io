// Turning a walking direction into words about the sun and your shadow.
import { angleDiff, distanceM, initialBearing, normalizeDeg, parseLatLon, stepsFor } from "../route/geo.js";
import { formatTime, parseDate, parseTime, solarNoon, sunPosition } from "./solar.js";

export const HIGH_SUN = 75; // above this, shadows are too short to read
export const LOW_SUN = 5; // below this, the sun may hide behind hills
export const MAX_ERROR = 20; // a clue is "valid" while its direction is off by less than this
const SNAP = 7.5; // within this many degrees, round to a plain phrase

const round5 = (x) => Math.round(x / 5) * 5;

/**
 * How to walk toward `target` (deg) when the sun is at `sunAzimuth`.
 * kinds: toward-shadow | toward-sun | shadow-left | shadow-right |
 *        shadow-turn { side, angle } | sun-turn { side, angle }
 * rel: the target's angle clockwise from the shadow (-180, 180].
 */
export function shadowInstruction(target, sunAzimuth) {
  const shadow = normalizeDeg(sunAzimuth + 180);
  const rel = angleDiff(shadow, target);
  if (Math.abs(rel) <= SNAP) return { kind: "toward-shadow", rel };
  if (Math.abs(rel) >= 180 - SNAP) return { kind: "toward-sun", rel };
  if (Math.abs(rel - 90) <= SNAP) return { kind: "shadow-left", rel };
  if (Math.abs(rel + 90) <= SNAP) return { kind: "shadow-right", rel };
  if (Math.abs(rel) < 90) return { kind: "shadow-turn", side: rel > 0 ? "right" : "left", angle: round5(Math.abs(rel)), rel };
  const fromSun = angleDiff(sunAzimuth, target);
  return { kind: "sun-turn", side: fromSun > 0 ? "right" : "left", angle: round5(Math.abs(fromSun)), rel };
}

/**
 * The clock times around `minutes` during which following the clue (worded
 * against the shadow at `minutes`) stays within MAX_ERROR of the target and
 * the sun is up. Searches up to `span` minutes each way.
 * Returns { start, end } in local minutes, or null if the sun is down.
 */
export function validWindow({ lat, lon, date, minutes, utcOffset, maxError = MAX_ERROR, span = 300 }) {
  const at = (t) => sunPosition({ lat, lon, date, time: t, utcOffset });
  const here = at(minutes);
  if (here.altitude <= 0) return null;
  const okAt = (t) => {
    const p = at(t);
    return p.altitude > 0 && Math.abs(angleDiff(here.azimuth, p.azimuth)) < maxError;
  };
  let start = minutes;
  while (start - minutes > -span && okAt(start - 1)) start--;
  let end = minutes;
  while (end - minutes < span && okAt(end + 1)) end++;
  return { start, end };
}

/** How fast the sun (and shadow) swings, in degrees per hour, around `minutes`. */
export function driftPerHour({ lat, lon, date, minutes, utcOffset }) {
  const a = sunPosition({ lat, lon, date, time: minutes - 30, utcOffset }).azimuth;
  const b = sunPosition({ lat, lon, date, time: minutes + 30, utcOffset }).azimuth;
  return Math.abs(angleDiff(a, b));
}

/**
 * Work out every clue.
 * clues: [{ time: "HH:MM", mode: "bearing" | "coords", bearing, fromCoord, toCoord, distance, notes }]
 * Returns { clues: [...], noon, problems }.
 */
export function planSun({ lat, lon, date, utcOffset, clues = [], stepCm = 70 }) {
  const problems = [];
  const la = parseFloat(lat);
  const lo = parseFloat(lon);
  const off = parseFloat(utcOffset);
  const day = parseDate(date);
  if (!Number.isFinite(la) || Math.abs(la) > 90 || !Number.isFinite(lo) || Math.abs(lo) > 180)
    problems.push({ level: "error", code: "sun-bad-place" });
  if (!day) problems.push({ level: "error", code: "sun-bad-date" });
  if (!Number.isFinite(off) || Math.abs(off) > 14) problems.push({ level: "error", code: "sun-bad-offset" });
  if (!clues.length) problems.push({ level: "error", code: "sun-no-clues" });
  if (problems.length) return { clues: [], noon: NaN, problems };

  // Israel keeps +3 from late March to late October; flag the likely slip.
  if (la > 29 && la < 34 && lo > 34 && lo < 36) {
    const summer = day.m >= 4 && day.m <= 10;
    if (summer && off === 2) problems.push({ level: "warning", code: "sun-offset-summer" });
    if (!summer && day.m !== 3 && off === 3) problems.push({ level: "warning", code: "sun-offset-winter" });
  }

  const place = { lat: la, lon: lo, date: day, utcOffset: off };
  const out = clues.map((clue, i) => {
    const n = i + 1;
    const minutes = parseTime(clue.time);
    const item = { index: i, n, minutes, notes: String(clue.notes ?? "").trim(), warnings: [] };
    if (!Number.isFinite(minutes)) {
      problems.push({ level: "error", code: "sun-bad-time", n });
      return item;
    }
    let target;
    let distance = parseFloat(clue.distance);
    if (clue.mode === "coords") {
      const a = parseLatLon(clue.fromCoord);
      const b = parseLatLon(clue.toCoord);
      if (!a || !b) {
        problems.push({ level: "error", code: "sun-bad-coords", n });
        return item;
      }
      target = initialBearing(a, b);
      if (!Number.isFinite(distance)) distance = distanceM(a, b);
    } else {
      target = parseFloat(clue.bearing);
      if (!Number.isFinite(target) || target < 0 || target > 360) {
        problems.push({ level: "error", code: "sun-bad-bearing", n });
        return item;
      }
      target = normalizeDeg(target);
    }
    const sun = sunPosition({ ...place, time: minutes });
    const window = validWindow({ ...place, minutes });
    Object.assign(item, {
      ok: true,
      timeText: formatTime(minutes),
      target,
      azimuth: sun.azimuth,
      altitude: sun.altitude,
      shadow: normalizeDeg(sun.azimuth + 180),
      instruction: shadowInstruction(target, sun.azimuth),
      window,
      drift: driftPerHour({ ...place, minutes }),
      distance: Number.isFinite(distance) && distance > 0 ? distance : NaN,
      steps: Number.isFinite(distance) && distance > 0 ? stepsFor(distance, stepCm) : NaN,
    });
    if (sun.altitude <= 0) {
      item.warnings.push("below");
      problems.push({ level: "error", code: "sun-below", n, time: item.timeText });
    } else if (sun.altitude < LOW_SUN) {
      item.warnings.push("low");
      problems.push({ level: "warning", code: "sun-low", n, alt: sun.altitude.toFixed(0) });
    } else if (sun.altitude > HIGH_SUN) {
      item.warnings.push("high");
      problems.push({ level: "warning", code: "sun-high", n, alt: sun.altitude.toFixed(0) });
    }
    if (window && window.end - window.start < 60) {
      item.warnings.push("short");
      problems.push({ level: "warning", code: "sun-short-window", n, from: formatTime(window.start), to: formatTime(window.end) });
    }
    return item;
  });

  return { clues: out, noon: solarNoon({ lon: lo, date: day, utcOffset: off }), problems };
}
