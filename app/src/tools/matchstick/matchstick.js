// Matchstick equations: a false equation in matches, made true by moving,
// taking away or adding one match. The digits are seven-segment; the sign is
// "+" (two matches) or "−" (one); "=" stays as it is. A puzzle is kept only
// when exactly one change fixes it, and the fixed equation's result is the
// code digit.
import { mulberry32 } from "../lettermaze/maze.js";

// Segments: a top, b top right, c bottom right, d bottom, e bottom left, f top left, g middle.
export const SEGS = "abcdefg";
export const DIGITS = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "acdefg", "abc", "abcdefg", "abcdfg"];
const toMask = (segs) => [...segs].reduce((m, ch) => m | (1 << SEGS.indexOf(ch)), 0);
const DIGIT_MASKS = DIGITS.map(toMask);
const digitOf = (mask) => DIGIT_MASKS.indexOf(mask);

// An equation as slots: [A, op, B, C]; a digit slot holds a 7-bit mask, the
// operator slot 1 bit (1: "+", with its upright match; 0: "−").
const SLOT_BITS = [7, 1, 7, 7];

export const encodeEq = ({ a, plus, b, c }) => [DIGIT_MASKS[a], plus ? 1 : 0, DIGIT_MASKS[b], DIGIT_MASKS[c]];

/** The equation the slots show, or null when a digit isn't one. */
export function readEq(slots) {
  const a = digitOf(slots[0]);
  const b = digitOf(slots[2]);
  const c = digitOf(slots[3]);
  if (a < 0 || b < 0 || c < 0) return null;
  return { a, plus: slots[1] === 1, b, c };
}

export const isTrue = (eq) => !!eq && (eq.plus ? eq.a + eq.b : eq.a - eq.b) === eq.c;

const positions = () => SLOT_BITS.flatMap((n, s) => Array.from({ length: n }, (_, bit) => [s, bit]));
const has = (slots, [s, bit]) => (slots[s] >> bit) & 1;
const flip = (slots, [s, bit]) => slots.map((v, i) => (i === s ? v ^ (1 << bit) : v));

/**
 * Every one-match change of a kind (move, remove, add) that leaves a true
 * equation: [{ from, to, slots }] (from/to are [slot, bit], or null).
 */
export function fixes(slots, kind) {
  const out = [];
  const all = positions();
  const on = all.filter((p) => has(slots, p));
  const off = all.filter((p) => !has(slots, p));
  const keep = (from, to, after) => isTrue(readEq(after)) && out.push({ from, to, slots: after });
  if (kind === "remove") for (const p of on) keep(p, null, flip(slots, p));
  if (kind === "add") for (const p of off) keep(null, p, flip(slots, p));
  if (kind === "move") for (const p of on) for (const q of off) keep(p, q, flip(flip(slots, p), q));
  return out;
}

/** All puzzles of a kind whose one fix gives `target` after the "=", with the sign allowed. */
export function puzzlesFor(target, kind, ops = "both") {
  const list = [];
  for (const plus of ops === "plus" ? [true] : ops === "minus" ? [false] : [true, false]) {
    for (let a = 0; a <= 9; a++) {
      const b = plus ? target - a : a - target;
      if (b < 0 || b > 9) continue;
      const solved = encodeEq({ a, plus, b, c: target });
      // Undo one change of the kind: removing a match means the puzzle had one more, and so on.
      const undo = kind === "remove" ? "add" : kind === "add" ? "remove" : "move";
      for (const back of variants(solved, undo)) {
        if (isTrue(readEq(back.slots)) || !readEq(back.slots)) continue;
        const found = fixes(back.slots, kind);
        if (found.length === 1) list.push({ kind, slots: back.slots, fix: found[0] });
      }
    }
  }
  // The same puzzle can come from two directions: keep one of each.
  const seen = new Set();
  return list.filter((p) => !seen.has(String(p.slots)) && seen.add(String(p.slots)));
}

// Every one-change neighbour of an equation (valid digits or not).
function variants(slots, kind) {
  const all = positions();
  const on = all.filter((p) => has(slots, p));
  const off = all.filter((p) => !has(slots, p));
  if (kind === "remove") return on.map((p) => ({ slots: flip(slots, p) }));
  if (kind === "add") return off.map((p) => ({ slots: flip(slots, p) }));
  return on.flatMap((p) => off.map((q) => ({ slots: flip(flip(slots, p), q) })));
}

/** Moves across two different numbers are harder to see than within one. */
const spread = (p) => (p.fix.from && p.fix.to && p.fix.from[0] !== p.fix.to[0] ? 1 : 0);

/**
 * The cards for a code: { cards: [{ digit, kind, slots, fix, eq }], digits, problems }.
 * kind: move | remove | add | mix.
 */
export function planMatchsticks({ code, kind = "move", ops = "both", seed = 1 }) {
  const problems = [];
  const raw = String(code || "");
  const digits = [...raw].filter((ch) => /[0-9]/.test(ch)).map(Number);
  if (!digits.length) problems.push({ level: "error", code: "mt-no-code" });
  else if (/[^0-9\s-]/.test(raw)) problems.push({ level: "warning", code: "mt-only-digits" });
  if (digits.length > 12) problems.push({ level: "error", code: "mt-too-long" });
  const rng = mulberry32(seed * 7919 + 17);
  const KINDS = ["move", "remove", "add"];
  const cards = [];
  if (!problems.some((p) => p.level === "error")) {
    digits.forEach((d, i) => {
      const order = kind === "mix" ? [KINDS[Math.floor(rng() * 3)], ...KINDS] : [kind, ...KINDS];
      let pool = [];
      for (const k of order) {
        pool = puzzlesFor(d, k, ops);
        if (pool.length) break;
      }
      if (!pool.length) {
        problems.push({ level: "error", code: "mt-impossible", digit: d, n: i + 1 });
        return;
      }
      // Prefer moves between numbers, then pick at random among the best.
      const best = Math.max(...pool.map(spread));
      const top = pool.filter((p) => spread(p) === best);
      const pick = top[Math.floor(rng() * top.length)];
      if (pick.kind !== kind && kind !== "mix") problems.push({ level: "info", code: "mt-other-kind", n: i + 1 });
      cards.push({ digit: d, ...pick, eq: readEq(pick.slots), solved: readEq(pick.fix.slots) });
    });
  }
  return { cards, digits, problems };
}
