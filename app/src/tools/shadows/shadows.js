// Shadow match: a black shadow and a few pictures; the picture the shadow
// belongs to shows where to go next. Nothing to read, for the youngest.
import { pictureById, picturesFor } from "../pictures/pictures.js";

// How many pictures to choose from, and whether the shadow is turned about.
export const LEVELS = { easy: { count: 3, mirror: false }, medium: { count: 4, mirror: false }, hard: { count: 6, mirror: true } };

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

/**
 * The puzzle: answer, a picture id; where: home | garden | park (the other
 * pictures come from there first). Returns { answer, choices: [picture],
 * mirror, problems }; the answer is one of the choices, never the first.
 */
export function planShadows({ answer = "", where = "home", level = "easy", seed = 1 }) {
  const pic = pictureById(answer);
  if (!pic) return { choices: [], problems: [{ level: "error", code: "sh-no-answer" }] };
  const { count, mirror } = LEVELS[level] || LEVELS.easy;
  const rng = mulberry32(seed * 6151 + 5);
  const here = where === "home" ? "home" : "out";
  const pool = picturesFor(where).filter((p) => p.id !== pic.id);
  const near = pool.filter((p) => p.where === here);
  const others = shuffle(near.length >= count - 1 ? near : pool, rng).slice(0, count - 1);
  // Not first: a child who circles the first picture shouldn't be right by chance.
  const at = 1 + Math.floor(rng() * (count - 1));
  const choices = [...others];
  choices.splice(at, 0, pic);
  return { answer: pic, choices, mirror, problems: [] };
}
