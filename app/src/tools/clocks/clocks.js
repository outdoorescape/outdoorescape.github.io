// Clock code: clocks whose hours (or time) give the lock's code. Three ways
// to read them (`read`):
//   hour  – each clock is one digit, the hour it shows; twelve o'clock is 0
//           (12:00 is 00:00 on a digital clock), so 10 and 11 never appear;
//   asis  – each clock's hour as it is written, one after another: 11:00
//           gives "11", 10:00 "10", 12:00 "12". The code is split into hours
//           here, using 10, 11 and 12 where its digits allow;
//   time  – one clock showing the whole code as a time: 6:32 for 632, and
//           06:32 for 0632.
// Levels (hour and asis): easy, the hour hand alone, pointing straight at
// the number; medium, both hands on the hour; hard, some minutes past, so
// the hour hand sits between two numbers.

export const READS = ["hour", "asis", "time"];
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

/** The hour that stands for a digit when each clock is a digit: 0 is twelve. */
export const hourOf = (d) => (d === 0 ? 12 : d);

/** Where the hands point, in degrees clockwise from 12. */
export function handAngles(hour, minute) {
  return { hour: (hour % 12) * 30 + (minute || 0) * 0.5, minute: (minute || 0) * 6 };
}

/**
 * The code as hours 1–12 written one after another, or null when it can't
 * be (a 0 that doesn't follow a 1). Where there is a choice ("11" is one
 * clock or two), it is made at random, so every hour gets its turn.
 */
export function splitHours(digits, rng = Math.random) {
  const go = (i) => {
    if (i === digits.length) return [];
    const one = digits[i] !== "0" ? [digits[i]] : [];
    const two = digits[i] === "1" && "012".includes(digits[i + 1] ?? "x") ? [digits.slice(i, i + 2)] : [];
    const tries = rng() < 0.6 ? [...two, ...one] : [...one, ...two];
    for (const h of tries) {
      const rest = go(i + h.length);
      if (rest) return [h, ...rest];
    }
    return null;
  };
  return go(0);
}

/**
 * lock: how many digits the lock has (0: don't check). A whole time fits
 * itself to it: 632 on a 4-digit lock is 06:32, and 0632 on a 3-digit one 6:32.
 */
export function planClocks({ code = "", read = "hour", level = "medium", seed = 1, lock = 0 } = {}) {
  const problems = [];
  let digits = String(code).replace(/\s/g, "");
  if (read === "time" && /^\d+$/.test(digits)) {
    if (lock === 4 && digits.length === 3) digits = `0${digits}`;
    else if (lock === 3 && digits.length === 4 && digits[0] === "0") digits = digits.slice(1);
  }
  if (!digits) problems.push({ level: "error", code: "ck-empty" });
  else if (/\D/.test(digits)) problems.push({ level: "error", code: "ck-digits" });
  else if (read !== "time" && digits.length > MAX_DIGITS) problems.push({ level: "error", code: "ck-long", max: MAX_DIGITS });
  else if (lock && digits.length !== lock) problems.push({ level: "error", code: "ck-lock", lock, got: digits.length });
  if (problems.length) return { clocks: [], problems, read, level };
  const rng = mulberry32(seed * 7919 + 17);
  // Hard: 5 to 50 minutes past, never so near the next hour that the hand
  // seems to point at it.
  const minuteFor = () => (level === "hard" ? 5 * (1 + Math.floor(rng() * 10)) : level === "medium" ? 0 : null);

  if (read === "time") {
    if (digits.length !== 3 && digits.length !== 4) return { clocks: [], problems: [{ level: "error", code: "ck-time-length" }], read, level };
    const hour = +digits.slice(0, -2);
    const minute = +digits.slice(-2);
    if (hour < 1 || hour > 12 || minute > 59)
      return { clocks: [], problems: [{ level: "error", code: "ck-time-bad", time: `${digits.slice(0, -2)}:${digits.slice(-2)}` }], read, level };
    return { clocks: [{ text: digits, hour, minute, pad: digits.length === 4 }], problems, read, level };
  }

  const parts = read === "asis" ? splitHours(digits, rng) : [...digits];
  if (!parts) return { clocks: [], problems: [{ level: "error", code: "ck-zero" }], read, level };
  const clocks = parts.map((text) => ({ text, hour: read === "asis" ? +text : hourOf(+text), minute: minuteFor() }));
  return { clocks, problems, read, level };
}

/** "4:35" as a digital clock shows it; "06:32" when the code wants the 0. */
export const timeText = ({ hour, minute, pad }) => `${pad ? String(hour).padStart(2, "0") : hour}:${String(minute || 0).padStart(2, "0")}`;
