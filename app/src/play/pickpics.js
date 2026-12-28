// Answering by tapping a picture: for children who can't type yet. A station
// whose puzzle's answer is one of the studio's pictures shows that picture on
// the phone among a few others; tapping the right one opens what follows.
import { pictureById, PICTURES } from "../tools/pictures/pictures.js";

/** The puzzles whose answer is a picture. */
export const PICTURE_TOOLS = new Set(["picture-diff", "colour-reveal", "shadows"]);

// The same choices, in the same order, each time the game is built.
function seedOf(text) {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}
function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The pictures to tap for a station, or null when its answer isn't a picture:
 * { name, choices: [{ e: emoji, n: name }] }. name is the right picture's
 * name in the game's language (the secret it opens with). The others come
 * from the same setting (at home, outside), the right one anywhere but first.
 */
export function pictureChoices(st, settings, lang = "he", count = 6) {
  if (!PICTURE_TOOLS.has(st?.type)) return null;
  const pic = pictureById(settings?.answer);
  if (!pic) return null;
  const L = lang === "he" || lang === "es" ? lang : "en";
  const rng = mulberry32(seedOf(`${st.id}/${pic.id}`));
  const pool = PICTURES.filter((p) => p.where === pic.where && p.id !== pic.id);
  for (let k = pool.length - 1; k > 0; k--) {
    const j = Math.floor(rng() * (k + 1));
    [pool[k], pool[j]] = [pool[j], pool[k]];
  }
  const list = pool.slice(0, count - 1);
  list.splice(1 + Math.floor(rng() * (count - 1)), 0, pic);
  return { name: pic[L], choices: list.map((p) => ({ e: p.emoji, n: p[L] })) };
}
