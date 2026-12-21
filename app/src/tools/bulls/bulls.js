// Bulls and cows: a code of different digits, and earlier guesses at it,
// each with how many digits are right and in place ("bulls") and how many are
// right but elsewhere ("cows"). The clues are chosen, or checked, so that only
// one code fits them all.
import { mulberry32 } from "../logicgrid/logicgrid.js";

export const MIN_LEN = 3;
export const MAX_LEN = 5;

/** Bulls and cows of a guess against the code (both strings of digits). */
export function score(code, guess) {
  let bulls = 0;
  let cows = 0;
  for (let i = 0; i < guess.length; i++) {
    if (guess[i] === code[i]) bulls++;
    else if (code.includes(guess[i])) cows++;
  }
  return { bulls, cows };
}

const distinct = (s) => new Set(s).size === s.length;

/**
 * Every code of `len` different digits (a leading 0 is allowed: it's a lock).
 * Worked out once for each length; the list is shared, so never change it.
 */
const CODES = new Map();
export function allCodes(len) {
  if (!CODES.has(len)) {
    const out = [];
    const walk = (prefix) => {
      if (prefix.length === len) return out.push(prefix);
      for (let d = 0; d <= 9; d++) if (!prefix.includes(String(d))) walk(prefix + d);
    };
    walk("");
    CODES.set(len, Object.freeze(out));
  }
  return CODES.get(len);
}

// The same as score(), as one number and without making an object: it runs
// for every code still open, for every try weighed.
function scoreN(code, guess) {
  let n = 0;
  for (let i = 0; i < guess.length; i++) {
    if (guess[i] === code[i]) n += 16;
    else if (code.includes(guess[i])) n++;
  }
  return n;
}
const fits = (cand, clues) => {
  for (const c of clues) if (scoreN(cand, c.guess) !== c.bulls * 16 + c.cows) return false;
  return true;
};

/** The codes that fit every clue. */
export const fitting = (len, clues) => allCodes(len).filter((cand) => fits(cand, clues));

/** The code as typed, cleaned, with what's wrong with it. */
export function readCode(text) {
  const code = String(text || "").replace(/[\s-]+/g, "");
  if (!code) return { code, problems: [{ code: "bc-no-code", level: "error" }] };
  if (/\D/.test(code)) return { code, problems: [{ code: "bc-not-digits", level: "error" }] };
  if (code.length < MIN_LEN || code.length > MAX_LEN) return { code, problems: [{ code: "bc-length", level: "error", min: MIN_LEN, max: MAX_LEN }] };
  if (!distinct(code)) return { code, problems: [{ code: "bc-repeat", level: "error" }] };
  return { code, problems: [] };
}

/** The organiser's own guesses, one per line; returns guesses and problems. */
export function readGuesses(text, len) {
  const guesses = [];
  const problems = [];
  String(text || "")
    .split("\n")
    .map((l) => l.replace(/[\s-]+/g, ""))
    .filter(Boolean)
    .forEach((g, i) => {
      if (/\D/.test(g) || g.length !== len || !distinct(g)) problems.push({ code: "bc-bad-guess", level: "error", n: i + 1, len });
      else guesses.push(g);
    });
  return { guesses, problems };
}

function shuffle(list, rand) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/**
 * Choose guesses that leave only the code. Each step tries a handful of
 * random guesses and keeps the one nearest the level's aim, so the clues stay
 * varied rather than optimal. "hard" then drops any clue the others make
 * unneeded, down to three.
 */
export function makeClues(code, { level = "medium", seed = 1 } = {}) {
  const rand = mulberry32(seed * 7919 + code.length);
  const pool = allCodes(code.length).filter((g) => g !== code);
  let left = allCodes(code.length);
  const clues = [];
  while (left.length > 1 && clues.length < 12) {
    let best = null;
    // With many codes still open, judge each try on a sample of them: the
    // choice only needs to be roughly right; the codes left are counted exactly.
    const sample = left.length > 1500 ? shuffle(left.slice(), rand).slice(0, 1500) : left;
    const tries = new Set();
    while (tries.size < Math.min(40, pool.length)) tries.add(pool[Math.floor(rand() * pool.length)]);
    for (const guess of tries) {
      if (clues.some((c) => c.guess === guess)) continue;
      const r = score(code, guess);
      if (r.bulls === code.length) continue;
      const clue = { guess, ...r };
      const kept = sample.filter((cand) => fits(cand, [clue])).length;
      if (kept >= sample.length) continue;
      const after = Math.round((kept * left.length) / sample.length);
      // Prefer clues that say something (not "nothing right" every time), then
      // the one nearest the level's aim: hard rules out the most, easier
      // levels leave more for the next clue, so each step is a smaller one.
      const dull = r.bulls + r.cows === 0 && clues.some((c) => c.bulls + c.cows === 0) ? 1 : 0;
      const aim = left.length * ({ easy: 0.25, medium: 0.12, hard: 0.05 }[level] ?? 0.12);
      const rank = dull * 1e6 + Math.abs(after - aim);
      if (!best || rank < best.rank) best = { clue, after, rank };
    }
    if (!best) break;
    clues.push(best.clue);
    left = left.filter((cand) => fits(cand, [best.clue]));
  }
  if (level === "hard") {
    for (let i = clues.length - 1; i >= 0 && clues.length > 3; i--) {
      const rest = clues.filter((_, k) => k !== i);
      if (fitting(code.length, rest).length === 1) clues.splice(i, 1);
    }
  }
  return clues;
}

/**
 * Everything the tool shows: the clues (made, or the organiser's own with
 * their feedback worked out), how many codes are left after each, and problems.
 */
export function planBulls({ code: codeText, own = "", useOwn = false, level = "medium", seed = 1 }) {
  const { code, problems } = readCode(codeText);
  if (problems.length) return { code, clues: [], left: [], problems };
  let clues;
  if (useOwn) {
    const read = readGuesses(own, code.length);
    if (read.problems.length) return { code, clues: [], left: [], problems: read.problems };
    if (!read.guesses.length) return { code, clues: [], left: [], problems: [{ code: "bc-no-guesses", level: "error" }] };
    clues = read.guesses.map((guess) => ({ guess, ...score(code, guess) }));
    if (clues.some((c) => c.guess === code)) problems.push({ code: "bc-gives-away", level: "error" });
  } else {
    clues = makeClues(code, { level, seed });
  }
  // How many codes still fit after each clue, for the organiser's key.
  let pool = allCodes(code.length);
  const left = clues.map((c) => (pool = pool.filter((cand) => fits(cand, [c]))).length);
  const remaining = pool;
  // A clue after which only the code was already left adds nothing.
  left.forEach((n, i) => {
    if (i > 0 && left[i - 1] === 1) problems.push({ code: "bc-spare", level: "warn", n: i + 1 });
  });
  if (remaining.length !== 1) {
    problems.push({
      code: "bc-not-unique",
      level: "error",
      count: remaining.length,
      some: remaining.filter((c) => c !== code).slice(0, 3).join(", "),
    });
  }
  return { code, clues, left, problems };
}

/** Split clues across `cards` cards, as evenly as can be, earlier cards fuller. */
export function splitClues(clues, cards) {
  const n = Math.max(1, Math.min(cards, clues.length));
  const out = [];
  let at = 0;
  for (let k = 0; k < n; k++) {
    const take = Math.ceil((clues.length - at) / (n - k));
    out.push(clues.slice(at, at + take));
    at += take;
  }
  return out;
}
