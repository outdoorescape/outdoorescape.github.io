// Letter sums (cryptarithm): an addition written in letters, each letter a
// different digit, numbers never starting with 0. A few letters may be given.
// The code is a row of letters whose digits the players work out. Every
// puzzle is checked to have exactly one solution.
import { mulberry32 } from "../numberpuzzle/sudoku.js";

export const LEVELS = {
  easy: { digits: [3, 3], clues: 4 },
  medium: { digits: [4, 3], clues: 2 },
  hard: { digits: [4, 4], clues: 1 },
};
const MAX_CODE = 6;

/**
 * How many ways (up to `stop`) to give the letters different digits so that
 * a + b = c, with `given` letters already known ({ letter: digit }).
 */
export function countSolutions(a, b, c, given = {}, stop = 2) {
  const A = [...a].reverse();
  const B = [...b].reverse();
  const C = [...c].reverse();
  if (C.length < Math.max(A.length, B.length) || C.length > Math.max(A.length, B.length) + 1) return 0;
  const leading = new Set([a, b, c].filter((w) => [...w].length > 1).map((w) => [...w][0]));
  const value = new Map(Object.entries(given));
  const used = new Set(value.values());
  for (const [l, d] of value) if (d === 0 && leading.has(l)) return 0;
  let found = 0;

  // Try each free digit for letter l, then go on.
  const withLetter = (l, next) => {
    if (l == null || value.has(l)) return next();
    for (let d = 0; d <= 9; d++) {
      if (used.has(d) || (d === 0 && leading.has(l))) continue;
      value.set(l, d);
      used.add(d);
      const stopNow = next();
      value.delete(l);
      used.delete(d);
      if (stopNow) return true;
    }
    return false;
  };

  const column = (i, carry) => {
    if (i === C.length) {
      if (carry === 0) found++;
      return found >= stop;
    }
    return withLetter(A[i], () =>
      withLetter(B[i], () => {
        const sum = (A[i] ? value.get(A[i]) : 0) + (B[i] ? value.get(B[i]) : 0) + carry;
        const d = sum % 10;
        const l = C[i];
        if (value.has(l)) return value.get(l) === d ? column(i + 1, Math.floor(sum / 10)) : false;
        if (used.has(d) || (d === 0 && leading.has(l))) return false;
        value.set(l, d);
        used.add(d);
        const stopNow = column(i + 1, Math.floor(sum / 10));
        value.delete(l);
        used.delete(d);
        return stopNow;
      }),
    );
  };
  column(0, 0);
  return found;
}

const randomNumber = (n, rng) => {
  let s = String(1 + Math.floor(rng() * 9));
  while (s.length < n) s += Math.floor(rng() * 10);
  return Number(s);
};

/**
 * planLetterSums({ code, level, alphabet, seed }) →
 * { rows: [a, b, c] in letters, given: [{ letter, digit }], codeWord, numbers, problems }.
 */
export function planLetterSums({ code = "", level = "easy", alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ", seed = 1 }) {
  const problems = [];
  const raw = String(code || "");
  const digits = [...raw].filter((ch) => /[0-9]/.test(ch)).map(Number);
  if (!digits.length) problems.push({ level: "error", code: "ls-no-code" });
  else if (/[^0-9\s-]/.test(raw)) problems.push({ level: "warning", code: "ls-only-digits" });
  if (digits.length > MAX_CODE) problems.push({ level: "error", code: "ls-too-long", max: MAX_CODE });
  const empty = { rows: [], given: [], codeWord: [], numbers: [], problems };
  if (problems.some((p) => p.level === "error")) return empty;

  const { digits: sizes, clues: maxClues } = LEVELS[level] || LEVELS.easy;
  const need = new Set(digits);
  const rng = mulberry32(seed * 40503 + 3);
  const letters = [...alphabet];

  for (let attempt = 0; attempt < 3000; attempt++) {
    const x = randomNumber(sizes[0], rng);
    const y = randomNumber(sizes[1], rng);
    const z = x + y;
    const all = `${x}${y}${z}`;
    const present = new Set([...all].map(Number));
    if (![...need].every((d) => present.has(d))) continue;
    // Each digit its own letter, at random.
    const pool = [...letters].sort(() => rng() - 0.5);
    const letterOf = new Map([...present].map((d, i) => [d, pool[i]]));
    const spell = (n) => [...String(n)].map((ch) => letterOf.get(Number(ch))).join("");
    const rows = [spell(x), spell(y), spell(z)];
    // Give letters away until there's one solution: first those not in the code.
    const given = {};
    const order = [...present].sort((p, q) => (need.has(p) - need.has(q)) || rng() - 0.5);
    let n = countSolutions(...rows, given);
    for (const d of order) {
      if (n === 1 || Object.keys(given).length >= maxClues) break;
      given[letterOf.get(d)] = d;
      n = countSolutions(...rows, given);
    }
    if (n !== 1) continue;
    // A clue that's part of the code gives it away: try again without one.
    if (Object.values(given).some((d) => need.has(d)) && attempt < 2500) continue;
    return {
      rows,
      given: Object.entries(given).map(([letter, digit]) => ({ letter, digit })),
      codeWord: digits.map((d) => letterOf.get(d)),
      numbers: [x, y, z],
      problems,
    };
  }
  problems.push({ level: "error", code: "ls-impossible" });
  return { ...empty, problems };
}
