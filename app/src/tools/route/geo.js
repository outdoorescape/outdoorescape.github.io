// Bearings, distances and coordinates for walking between stations.
// Angles in degrees, distances in metres. Coordinates: { lat, lon } in
// decimal degrees (north and east positive).

const R = 6371008.8; // mean Earth radius (m)
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

/** An angle folded into [0, 360). */
export function normalizeDeg(a) {
  const x = a % 360;
  return x < 0 ? x + 360 : x === 360 ? 0 : x + 0; // + 0 turns -0 into 0
}

/** The signed difference b - a, folded into (-180, 180]. */
export function angleDiff(a, b) {
  const d = normalizeDeg(b - a);
  return d > 180 ? d - 360 : d;
}

/** Great-circle (haversine) distance in metres. */
export function distanceM(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial great-circle bearing from a to b, degrees clockwise from true north. */
export function initialBearing(a, b) {
  const φ1 = rad(a.lat);
  const φ2 = rad(b.lat);
  const dλ = rad(b.lon - a.lon);
  const y = Math.sin(dλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(dλ);
  return normalizeDeg(deg(Math.atan2(y, x)));
}

/** Magnetic bearing for a true bearing, given the declination (east positive). */
export function toMagnetic(trueBearing, declinationEast) {
  return normalizeDeg(trueBearing - declinationEast);
}

/** Number of steps to cover a distance with a given step length in cm. */
export function stepsFor(distance, stepCm) {
  return stepCm > 0 ? Math.round((distance * 100) / stepCm) : 0;
}

export const POINTS = {
  es: ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO"],
  en: ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"],
  he: [
    "צפון", "צפון-צפון-מזרח", "צפון-מזרח", "מזרח-צפון-מזרח",
    "מזרח", "מזרח-דרום-מזרח", "דרום-מזרח", "דרום-דרום-מזרח",
    "דרום", "דרום-דרום-מערב", "דרום-מערב", "מערב-דרום-מערב",
    "מערב", "מערב-צפון-מערב", "צפון-מערב", "צפון-צפון-מערב",
  ],
};

/** The 16-point compass name of a bearing ("WSW"), in English, Hebrew or Spanish ("OSO"). */
export function compassPoint(bearing, code = "en") {
  return (POINTS[code] || POINTS.en)[Math.round(normalizeDeg(bearing) / 22.5) % 16];
}

/**
 * The compass name as printed on a card: Hebrew and Spanish add the English
 * letters a compass dial shows ("מערב · W", "OSO · WSW") when they differ.
 */
export function cardPoint(bearing, code = "en") {
  const own = compassPoint(bearing, code);
  const en = compassPoint(bearing, "en");
  return code === "en" || own === en ? own : `${own} · ${en}`;
}

/**
 * One coordinate in decimal degrees from text such as "29.79", "-34.5",
 * "29°47.123'N", "N 29 47 07.4" or "29:47.123". Returns
 * { value, hemi } (hemi: "N" | "S" | "E" | "W" | "") or null.
 */
export function parseCoordinate(text) {
  const s = String(text ?? "").trim().toUpperCase();
  if (!s) return null;
  const hemis = s.match(/[NSEW]/g) || [];
  if (hemis.length > 1 || /[^\d\s.°º'′"″:NSEW+-]/.test(s)) return null;
  const nums = s.match(/\d+(?:\.\d+)?|\.\d+/g);
  if (!nums || nums.length > 3) return null;
  const [d, m = 0, sec = 0] = nums.map(Number);
  if (nums.length > 1 && (m >= 60 || sec >= 60 || !Number.isInteger(d))) return null;
  if (nums.length > 2 && !Number.isInteger(m)) return null;
  const hemi = hemis[0] || "";
  const negative = /^\s*-/.test(s) || hemi === "S" || hemi === "W";
  const value = (d + m / 60 + sec / 3600) * (negative ? -1 : 1);
  return { value, hemi };
}

/**
 * A position from text: "29.79123, 34.98765", "29.79 34.99",
 * "29°47.474'N 34°59.259'E" or "N29 47.474 E34 59.259". null if unreadable.
 */
export function parseLatLon(text) {
  const s = String(text ?? "").trim().toUpperCase();
  if (!s) return null;
  let parts;
  if (/[,;]/.test(s)) parts = s.split(/[,;]/);
  else if (/[NS]/.test(s) && /[EW]/.test(s)) {
    const first = s.search(/[NSEW]/);
    const leading = !/\d/.test(s.slice(0, first));
    if (leading) {
      const second = s.slice(first + 1).search(/[NSEW]/) + first + 1;
      parts = [s.slice(0, second), s.slice(second)];
    } else parts = [s.slice(0, first + 1), s.slice(first + 1)];
  } else parts = s.split(/\s+/);
  if (parts.length !== 2) return null;
  let a = parseCoordinate(parts[0]);
  let b = parseCoordinate(parts[1]);
  if (!a || !b) return null;
  // Written longitude first ("34.99E 29.79N")? Put latitude first.
  if ("EW".includes(a.hemi) && a.hemi && "NS".includes(b.hemi) && b.hemi) [a, b] = [b, a];
  if ((a.hemi && !"NS".includes(a.hemi)) || (b.hemi && !"EW".includes(b.hemi))) return null;
  if (Math.abs(a.value) > 90 || Math.abs(b.value) > 180) return null;
  return { lat: a.value, lon: b.value };
}

/**
 * A position as printed text.
 * "dd": "29.79123, 34.98765" (5 decimals, about a metre).
 * "dm": "N 29°47.474' E 34°59.259'" (minutes to 3 decimals, like most GPS units).
 */
export function formatLatLon({ lat, lon }, format = "dd") {
  if (format === "dm") {
    const part = (v, pos, neg, width) => {
      const thousandths = Math.round(Math.abs(v) * 60000);
      const d = Math.floor(thousandths / 60000);
      const m = (thousandths - d * 60000) / 1000;
      return `${v < 0 ? neg : pos} ${String(d).padStart(width, "0")}°${m.toFixed(3).padStart(6, "0")}'`;
    };
    return `${part(lat, "N", "S", 2)} ${part(lon, "E", "W", 3)}`;
  }
  return `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/**
 * Replace chosen digits of a text by letters, for a coordinate chain.
 * hidden: ordinals of the digits to hide (0 = the first digit in the text).
 * Letters go A, B, C… in reading order. Returns
 * { parts: [{ ch, letter }], letters: [{ letter, digit, ordinal }] }.
 */
export function maskDigits(text, hidden = []) {
  const hide = new Set(hidden);
  const parts = [];
  const letters = [];
  let ordinal = 0;
  for (const ch of String(text)) {
    if (/\d/.test(ch)) {
      if (hide.has(ordinal) && letters.length < LETTERS.length) {
        const letter = LETTERS[letters.length];
        letters.push({ letter, digit: ch, ordinal });
        parts.push({ ch, letter, ordinal });
      } else parts.push({ ch, letter: null, ordinal });
      ordinal++;
    } else parts.push({ ch, letter: null, ordinal: null });
  }
  return { parts, letters };
}

/**
 * Work out every leg of a route.
 * legs: [{ from, to, mode: "coords" | "manual", fromCoord, toCoord, bearing, distance, notes, hidden, clues }]
 * An empty from-name or from-coordinate continues from the previous leg's destination.
 * Returns { legs: [{ index, from, to, a, b, bearing, magnetic, distance, steps, notes, hidden, clues }], problems }.
 */
export function planRoute({ legs = [], declination = 0, stepCm = 70 } = {}) {
  const problems = [];
  const out = [];
  let prev = null;
  const decl = Number(declination) || 0;
  legs.forEach((leg, i) => {
    const n = i + 1;
    const from = String(leg.from ?? "").trim() || prev?.to || "";
    const to = String(leg.to ?? "").trim();
    let a = null;
    let b = null;
    let bearing;
    let distance;
    if (leg.mode === "manual") {
      bearing = parseFloat(leg.bearing);
      distance = parseFloat(leg.distance);
      if (!Number.isFinite(bearing) || bearing < 0 || bearing > 360) {
        problems.push({ level: "error", code: "route-bad-bearing", n });
        bearing = NaN;
      }
      if (!Number.isFinite(distance) || distance <= 0) {
        problems.push({ level: "error", code: "route-bad-distance", n });
        distance = NaN;
      }
      bearing = normalizeDeg(bearing);
    } else {
      a = String(leg.fromCoord ?? "").trim() ? parseLatLon(leg.fromCoord) : prev?.b || null;
      b = parseLatLon(leg.toCoord);
      if (!a) problems.push({ level: "error", code: String(leg.fromCoord ?? "").trim() ? "route-bad-from" : "route-no-from", n });
      if (!b) problems.push({ level: "error", code: String(leg.toCoord ?? "").trim() ? "route-bad-to" : "route-no-to", n });
      if (a && b) {
        distance = distanceM(a, b);
        bearing = initialBearing(a, b);
        if (distance < 3) problems.push({ level: "warning", code: "route-same-place", n });
        else if (distance > 5000) problems.push({ level: "warning", code: "route-far", n, km: (distance / 1000).toFixed(1) });
      } else {
        bearing = NaN;
        distance = NaN;
      }
    }
    const item = {
      index: i,
      n,
      from,
      to,
      a,
      b,
      bearing,
      magnetic: Number.isFinite(bearing) ? toMagnetic(bearing, decl) : NaN,
      distance,
      steps: Number.isFinite(distance) ? stepsFor(distance, stepCm) : NaN,
      notes: String(leg.notes ?? "").trim(),
      hidden: Array.isArray(leg.hidden) ? leg.hidden : [],
      clues: leg.clues || {},
    };
    out.push(item);
    prev = item;
  });
  if (!legs.length) problems.push({ level: "error", code: "route-no-legs" });
  return { legs: out, problems };
}
