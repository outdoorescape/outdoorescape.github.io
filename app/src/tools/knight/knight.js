// Knight's path: the message's letters on a chessboard, read by jumping like a
// chess knight from the marked square, always to a square with a letter not
// yet visited. The path is built so that there is never a choice: from each
// letter exactly one knight jump lands on an unvisited letter. Decoy letters
// sit only where no letter on the path can jump to.
import { alphabetOf, foldAccents } from "../../alphabets.js";
import { mulberry32 } from "../lettermaze/maze.js";

const JUMPS = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2],
  [1, -2], [1, 2], [2, -1], [2, 1],
];

const HEBREW = /[\u0590-\u05FF]/;
const SPANISH = /[ñáéíóúü]/i;

/** The message's letters and digits, upper case, accents off but Ñ kept. */
export const messageLetters = (message) =>
  [...foldAccents(message).toLocaleUpperCase("en")].filter((ch) => /[\p{L}\p{N}]/u.test(ch));

export const SIZES = [5, 6, 7, 8, 9, 10];

/** Squares a knight can jump to from square i on an n×n board. */
export function jumps(n, i) {
  const r = Math.floor(i / n);
  const c = i % n;
  const out = [];
  for (const [dr, dc] of JUMPS) {
    const rr = r + dr;
    const cc = c + dc;
    if (rr >= 0 && rr < n && cc >= 0 && cc < n) out.push(rr * n + cc);
  }
  return out;
}

const isJump = (n, a, b) => jumps(n, a).includes(b);

/**
 * A path of `length` squares with no shortcuts: square k is a knight's jump
 * from square k−1 and from no earlier square. Random depth-first search with
 * a work limit; null if none was found.
 */
export function findPath(n, length, rng, budget = 40000) {
  const path = [];
  const used = new Uint8Array(n * n);
  let work = 0;
  const fits = (sq) => {
    if (used[sq]) return false;
    for (let k = 0; k < path.length - 1; k++) if (isJump(n, path[k], sq)) return false;
    return true;
  };
  const shuffle = (list) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };
  const grow = () => {
    if (path.length === length) return true;
    if (++work > budget) return false;
    const last = path[path.length - 1];
    // Prefer squares with fewer ways on (Warnsdorff), randomly among equals.
    const next = shuffle(jumps(n, last).filter(fits))
      .map((sq) => ({ sq, deg: jumps(n, sq).filter((x) => !used[x]).length }))
      .sort((a, b) => a.deg - b.deg);
    for (const { sq } of next) {
      path.push(sq);
      used[sq] = 1;
      if (grow()) return true;
      path.pop();
      used[sq] = 0;
    }
    return false;
  };
  const starts = shuffle([...Array(n * n).keys()]);
  for (const start of starts.slice(0, 12)) {
    path.length = 0;
    used.fill(0);
    path.push(start);
    used[start] = 1;
    if (grow()) return [...path];
    if (work > budget) break;
  }
  return null;
}

/**
 * Plan the board: { n, path, cells: [{ letter, step|null, decoy }], start,
 * rtl, problems }.
 */
export function planKnight({ message, size = 0, decoys = "some", seed = 1 }) {
  const letters = messageLetters(message);
  const problems = [];
  const rtl = HEBREW.test(letters.join(""));
  if (!letters.length) return { problems: [{ level: "error", code: "kn-no-message" }], letters, rtl };
  const rng = mulberry32(seed * 7919 + letters.length);
  const sizes = size ? [size] : SIZES.filter((s) => s * s >= letters.length * 2.2 || s === 10);
  let path = null;
  let n = 0;
  for (const s of sizes) {
    path = findPath(s, letters.length, rng);
    if (path) {
      n = s;
      break;
    }
  }
  if (!path) {
    problems.push({ level: "error", code: size ? "kn-too-long-size" : "kn-too-long", size, letters: letters.length });
    return { problems, letters, rtl };
  }
  const cells = Array.from({ length: n * n }, () => ({ letter: "", step: null, decoy: false }));
  path.forEach((sq, k) => Object.assign(cells[sq], { letter: letters[k], step: k + 1 }));
  // Decoys only where no letter on the path can jump to.
  const reachable = new Set(path.flatMap((sq) => jumps(n, sq)));
  const free = cells.map((_, i) => i).filter((i) => !cells[i].step && !reachable.has(i));
  const share = { none: 0, some: 0.55, all: 1 }[decoys] ?? 0.55;
  // Decoys from the message's own alphabet: Spanish (with Ñ) when it has Ñ or an accent.
  const pool = rtl
    ? alphabetOf("he")
    : /\d/.test(letters.join("")) && !/[A-Z]/.test(letters.join(""))
      ? "0123456789"
      : alphabetOf(SPANISH.test(String(message)) ? "es" : "en");
  const msgPool = [...new Set(letters)];
  for (const i of free) {
    if (rng() >= share) continue;
    // Half the decoys borrow the message's own letters, so they can't be told apart.
    const from = rng() < 0.5 ? msgPool : [...pool];
    Object.assign(cells[i], { letter: from[Math.floor(rng() * from.length)], decoy: true });
  }
  if (letters.length > n * n * 0.45) problems.push({ level: "warning", code: "kn-crowded" });
  return { n, path, cells, start: path[0], letters, rtl, problems };
}

/** Read the board as a player would; returns the letters, or null if ever stuck with a choice. */
export function solve(plan) {
  const { n, cells, start } = plan;
  const seen = new Set([start]);
  const out = [cells[start].letter];
  let at = start;
  for (;;) {
    const next = jumps(n, at).filter((sq) => cells[sq].letter && !seen.has(sq));
    if (next.length === 0) return out;
    if (next.length > 1) return null;
    at = next[0];
    seen.add(at);
    out.push(cells[at].letter);
  }
}

/** Chess-style name of a square: files a, b, c… from the left, ranks from the bottom. */
export function squareName(n, i) {
  return `${"abcdefghij"[i % n]}${n - Math.floor(i / n)}`;
}
