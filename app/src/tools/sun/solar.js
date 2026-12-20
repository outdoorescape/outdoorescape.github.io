// Where the sun is: azimuth and altitude for a place, date and local clock
// time, after NOAA's solar position calculator (Meeus, "Astronomical
// Algorithms"). Good to well under a degree for years 1900–2100, which is far
// finer than anyone reads a shadow.
//
// Time is given as local clock time plus an explicit UTC offset in hours
// (Israel: +2 in winter, +3 in summer time), so there is no hidden time-zone
// or daylight-saving logic.

const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const fold = (a) => ((a % 360) + 360) % 360;

/** "HH:MM" (or "H.MM", "HHMM") to minutes after midnight, or NaN. */
export function parseTime(text) {
  const m = String(text ?? "").trim().match(/^(\d{1,2})(?:[:.]?(\d{2}))?$/);
  if (!m) return NaN;
  const h = Number(m[1]);
  const min = Number(m[2] || 0);
  return h < 24 && min < 60 ? h * 60 + min : NaN;
}

/** Minutes after midnight as "HH:MM" (wrapping past midnight). */
export function formatTime(minutes) {
  const t = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

/** "YYYY-MM-DD" to { y, m, d }, or null. */
export function parseDate(text) {
  const m = String(text ?? "").trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  const [y, mo, d] = m.slice(1).map(Number);
  const check = new Date(Date.UTC(y, mo - 1, d));
  return check.getUTCMonth() === mo - 1 && check.getUTCDate() === d ? { y, m: mo, d } : null;
}

/** Julian day of a UTC instant given as milliseconds since 1970. */
export const julianDay = (ms) => ms / 86400000 + 2440587.5;

/**
 * Sun's apparent ecliptic data for a Julian day: declination (deg) and the
 * equation of time (minutes; true solar minus mean solar time).
 */
export function sunCoordinates(jd) {
  const T = (jd - 2451545) / 36525;
  const L0 = fold(280.46646 + T * (36000.76983 + T * 0.0003032));
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C =
    Math.sin(rad(M)) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
    Math.sin(rad(2 * M)) * (0.019993 - 0.000101 * T) +
    Math.sin(rad(3 * M)) * 0.000289;
  const omega = 125.04 - 1934.136 * T;
  const lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(rad(omega));
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(rad(omega));
  const declination = deg(Math.asin(Math.sin(rad(eps)) * Math.sin(rad(lambda))));
  const y = Math.tan(rad(eps / 2)) ** 2;
  const eqTime =
    4 *
    deg(
      y * Math.sin(2 * rad(L0)) -
        2 * e * Math.sin(rad(M)) +
        4 * e * y * Math.sin(rad(M)) * Math.cos(2 * rad(L0)) -
        0.5 * y * y * Math.sin(4 * rad(L0)) -
        1.25 * e * e * Math.sin(2 * rad(M)),
    );
  return { declination, eqTime };
}

/** Atmospheric refraction (deg) to add to a geometric altitude, as NOAA does. */
export function refraction(altitude) {
  if (altitude > 85) return 0;
  const te = Math.tan(rad(altitude));
  let arcsec;
  if (altitude > 5) arcsec = 58.1 / te - 0.07 / te ** 3 + 0.000086 / te ** 5;
  else if (altitude > -0.575) arcsec = 1735 + altitude * (-518.2 + altitude * (103.4 + altitude * (-12.79 + altitude * 0.711)));
  else arcsec = -20.774 / te;
  return arcsec / 3600;
}

/** UTC milliseconds for a local date, clock minutes and UTC offset (hours). */
export function utcMillis({ y, m, d }, minutes, utcOffset) {
  return Date.UTC(y, m - 1, d) + (minutes - utcOffset * 60) * 60000;
}

/**
 * The sun seen from { lat, lon } at a local date ({ y, m, d } or "YYYY-MM-DD"),
 * clock time (minutes after midnight or "HH:MM") and UTC offset (hours).
 * Returns { azimuth (deg clockwise from true north), altitude (deg, with
 * refraction), declination, eqTime (min), hourAngle (deg) }.
 */
export function sunPosition({ lat, lon, date, time, utcOffset = 0 }) {
  const day = typeof date === "string" ? parseDate(date) : date;
  const minutes = typeof time === "string" ? parseTime(time) : time;
  const ms = utcMillis(day, minutes, utcOffset);
  const { declination, eqTime } = sunCoordinates(julianDay(ms));
  const utcMinutes = (((ms / 60000) % 1440) + 1440) % 1440;
  const trueSolar = (((utcMinutes + eqTime + 4 * lon) % 1440) + 1440) % 1440;
  let hourAngle = trueSolar / 4 - 180;
  if (hourAngle < -180) hourAngle += 360;
  const φ = rad(lat);
  const δ = rad(declination);
  const H = rad(hourAngle);
  const cosZ = Math.sin(φ) * Math.sin(δ) + Math.cos(φ) * Math.cos(δ) * Math.cos(H);
  const zenith = deg(Math.acos(Math.max(-1, Math.min(1, cosZ))));
  const geometric = 90 - zenith;
  // Measured from south toward west, then turned to start from north.
  const azimuth = fold(deg(Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(φ) - Math.tan(δ) * Math.cos(φ))) + 180);
  return { azimuth, altitude: geometric + refraction(geometric), declination, eqTime, hourAngle };
}

/** Local clock minutes of solar noon (the sun due south/north) on a date. */
export function solarNoon({ lon, date, utcOffset = 0 }) {
  const day = typeof date === "string" ? parseDate(date) : date;
  // Two passes: the equation of time barely changes over a few hours.
  let noon = 720 - 4 * lon + utcOffset * 60;
  for (let i = 0; i < 2; i++) {
    const { eqTime } = sunCoordinates(julianDay(utcMillis(day, noon, utcOffset)));
    noon = 720 - 4 * lon - eqTime + utcOffset * 60;
  }
  return noon;
}
