// Clock code: each digit of the lock's code is a clock; the hour it shows is
// the digit. Ten o'clock stands for 0, so 11 and 12 never appear.
// easy: the hour hand alone, pointing straight at the number;
// medium: both hands, on the hour; hard: both hands at some minutes past,
// so the hour hand sits between two numbers and has to be read with care.

export const LEVELS = ["easy", "medium", "hard"];
export const MAX_DIGITS = 8;

function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The hour that stands for a digit: 1–9 as they are, 0 as 10. */
export const hourOf = (d) => (d === 0 ? 10 : d);

/** Where the hands point, in degrees clockwise from 12. */
export function handAngles(hour, minute) {
  return { hour: (hour % 12) * 30 + (minute || 0) * 0.5, minute: (minute || 0) * 6 };
}

export function planClocks({ code = "", level = "medium", seed = 1 } = {}) {
  const problems = [];
  const digits = String(code).replace(/\s/g, "");
  if (!digits) problems.push({ level: "error", code: "ck-empty" });
  else if (/\D/.test(digits)) problems.push({ level: "error", code: "ck-digits" });
  else if (digits.length > MAX_DIGITS) problems.push({ level: "error", code: "ck-long", max: MAX_DIGITS });
  if (problems.length) return { clocks: [], problems, level };
  const rng = mulberry32(seed * 7919 + 17);
  const clocks = [...digits].map((ch) => {
    const digit = +ch;
    const hour = hourOf(digit);
    // Hard: 5 to 50 minutes past, never so close to the next hour that the
    // hand seems to point at it.
    const minute = level === "hard" ? 5 * (1 + Math.floor(rng() * 10)) : level === "medium" ? 0 : null;
    return { digit, hour, minute };
  });
  return { clocks, problems, level };
}

/** "4:35", or "4:00", as a digital clock shows it. */
export const timeText = ({ hour, minute }) => `${hour}:${String(minute || 0).padStart(2, "0")}`;
