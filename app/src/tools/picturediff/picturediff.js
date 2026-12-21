// What's missing? Two pictures of the same things; one of them is missing
// from the second picture (or added to it), and that one shows where to go
// next. For children who can't read yet: nothing to read, only to look.
import { pictureById, picturesFor } from "../pictures/pictures.js";

export const LEVELS = ["easy", "medium", "hard"];
export const MODES = ["missing", "extra"];
// How many things in a picture, and whether the second picture moves them about.
const SIZES = { easy: { count: 6, move: false }, medium: { count: 9, move: false }, hard: { count: 12, move: true } };

function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Columns and rows for n things in a picture about w:h. */
export function gridFor(n, aspect = 1.3) {
  const cols = Math.max(2, Math.round(Math.sqrt(n * aspect)));
  return { cols, rows: Math.ceil(n / cols) };
}

/**
 * The two pictures. answer: a picture id; where: home | garden | park (which
 * things keep it company); mode: missing (the second picture lacks it) |
 * extra (the second picture has it as well).
 * Returns { answer, a, b, cols, rows, problems }, each picture a list of
 * { id, emoji, x, y, size, turn } with x, y from 0 to 1.
 */
export function planPictureDiff({ answer = "", where = "home", level = "easy", mode = "missing", seed = 1, aspect = 1.3 }) {
  const pic = pictureById(answer);
  if (!pic) return { problems: [{ level: "error", code: "pd-no-answer" }], a: [], b: [] };
  const { count, move } = SIZES[level] || SIZES.easy;
  const rng = mulberry32(seed * 7907 + 11);
  // Company from the same setting first, so the pictures make sense.
  const pool = picturesFor(where).filter((p) => p.id !== pic.id);
  const here = where === "home" ? "home" : "out";
  const near = pool.filter((p) => p.where === here);
  const others = shuffle(near.length >= count - 1 ? near : pool, rng).slice(0, count - 1);
  const things = shuffle([...others, pic], rng);
  const { cols, rows } = gridFor(count, aspect);
  const cells = shuffle(Array.from({ length: cols * rows }, (_, i) => i), rng).slice(0, count);
  const place = (p, cell) => {
    const c = cell % cols;
    const r = Math.floor(cell / cols);
    return {
      id: p.id,
      emoji: p.emoji,
      x: (c + 0.5 + (rng() - 0.5) * 0.3) / cols,
      y: (r + 0.5 + (rng() - 0.5) * 0.3) / rows,
      size: 0.85 + rng() * 0.25,
      turn: Math.round((rng() - 0.5) * 24),
    };
  };
  const full = things.map((p, i) => place(p, cells[i]));
  let without = full.filter((x) => x.id !== pic.id);
  // Harder: the second picture's things swap places, so it isn't enough to
  // look for an empty spot.
  if (move) {
    const spots = shuffle(without.map(({ x, y }) => ({ x, y })), rng);
    without = without.map((x, i) => ({ ...x, ...spots[i] }));
  }
  const [a, b] = mode === "extra" ? [without, full] : [full, without];
  return { answer: pic, a, b, cols, rows, mode: mode === "extra" ? "extra" : "missing", problems: [] };
}
