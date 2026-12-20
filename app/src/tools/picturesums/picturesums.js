// Picture equations: each picture stands for a digit, and a few sums with the
// pictures give their values ("🍎 + 🍎 + 🍎 = 12"). The code is read from a
// row of pictures. Every puzzle is checked to have exactly one answer.
import { mulberry32 } from "../numberpuzzle/sudoku.js";

export const SETS = {
  fruit: ["🍎", "🍌", "🍇", "🍓", "🍊", "🍉", "🍐", "🍒", "🥝", "🍋"],
  desert: ["🐪", "🦂", "🐍", "🦎", "🌵", "🦅", "🐐", "🌴", "⛺", "☀️"],
  party: ["🎈", "🎁", "🎂", "🍭", "🧁", "🎉", "🍬", "🎀", "🪅", "🍩"],
  shapes: ["★", "●", "▲", "■", "◆", "♥", "✚", "☾", "♣", "⬟"],
};
export const LEVELS = ["easy", "medium", "hard"];
const MAX_CODE = 8;
const MAX_RESULT = 99;

/** The value of an equation's left side: [s, op, s, op, s], × before + and −. */
export function evaluate(tokens, values) {
  const groups = [];
  let product = values[tokens[0]];
  let sign = 1;
  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i];
    const v = values[tokens[i + 1]];
    if (op === "×") product *= v;
    else {
      groups.push(sign * product);
      sign = op === "−" ? -1 : 1;
      product = v;
    }
  }
  groups.push(sign * product);
  return groups.reduce((a, b) => a + b, 0);
}

const symbolsOf = (tokens) => tokens.filter((_, i) => i % 2 === 0);

/** How many ways (up to `stop`) to give the k pictures digits 0–9 that make every sum right. */
export function countSolutions(k, equations, stop = 2) {
  // Check each equation as soon as its last picture has a value.
  const due = Array.from({ length: k }, () => []);
  for (const e of equations) due[Math.max(...symbolsOf(e.tokens))].push(e);
  const values = new Array(k).fill(0);
  let found = 0;
  const go = (i) => {
    if (i === k) {
      found++;
      return found >= stop;
    }
    for (let v = 0; v <= 9; v++) {
      values[i] = v;
      if (due[i].every((e) => evaluate(e.tokens, values) === e.result) && go(i + 1)) return true;
    }
    return false;
  };
  go(0);
  return found;
}

const pickOf = (rng) => (list) => list[Math.floor(rng() * list.length)];

// A sum that brings in picture i, with pictures before it the players know.
function chainEquation(i, values, level, rng) {
  const pick = pickOf(rng);
  const known = Array.from({ length: i }, (_, j) => j);
  const ops = level === "easy" ? ["+"] : ["+", "+", "−", "×"];
  const tokens = [i];
  const terms = i === 0 ? 1 + Math.floor(rng() * 2) : 1 + Math.floor(rng() * 2);
  for (let t = 0; t < terms; t++) {
    const op = pick(ops);
    // × with a known 0 or 1 hides the new picture's value: use + then.
    let s = i === 0 || rng() < 0.35 ? i : pick(known);
    tokens.push(op === "×" && values[s] <= 1 && s !== i ? "+" : op, s);
  }
  if (!tokens.slice(2).some((x, j) => j % 2 === 0 && x !== i) && i > 0 && rng() < 0.7) tokens.push("+", pick(known));
  return tokens;
}

function randomEquation(k, level, rng) {
  const pick = pickOf(rng);
  const n = 2 + Math.floor(rng() * 2);
  const tokens = [Math.floor(rng() * k)];
  for (let t = 1; t < n; t++) tokens.push(pick(["+", "+", "−", "×"]), Math.floor(rng() * k));
  return tokens;
}

const okResult = (r) => Number.isInteger(r) && r >= 0 && r <= MAX_RESULT;

// The same pictures and signs in another order is the same sum to a player.
const sameAs = (a) => (b) =>
  JSON.stringify([...a.tokens.map(String)].sort()) === JSON.stringify([...b.tokens.map(String)].sort()) && a.result === b.result;

/**
 * plan({ code: "472", level, set, seed }) → { pictures, values, equations, codeRow, problems }.
 * The code's different digits each get a picture; codeRow is the picture of
 * each digit of the code, in order.
 */
export function planPictureSums({ code = "", level = "easy", set = "fruit", seed = 1 }) {
  const problems = [];
  const raw = String(code || "");
  const digits = [...raw].filter((ch) => /[0-9]/.test(ch)).map(Number);
  if (!digits.length) problems.push({ level: "error", code: "ps-no-code" });
  else if (/[^0-9\s-]/.test(raw)) problems.push({ level: "warning", code: "ps-only-digits" });
  if (digits.length > MAX_CODE) problems.push({ level: "error", code: "ps-too-long", max: MAX_CODE });
  const empty = { pictures: [], values: [], equations: [], codeRow: [], problems };
  if (problems.some((p) => p.level === "error")) return empty;

  // Pictures in the order the code first uses them; their values are the digits.
  const values = [...new Set(digits)];
  const k = values.length;
  const rng = mulberry32(seed * 104729 + 7);
  const shuffled = [...(SETS[set] || SETS.fruit)].sort(() => rng() - 0.5);
  const pictures = shuffled.slice(0, k);
  const codeRow = digits.map((d) => values.indexOf(d));

  for (let attempt = 0; attempt < 400; attempt++) {
    const equations = [];
    if (level === "hard" && k > 1) {
      // Sums of two or three different pictures: none gives a value alone.
      for (let tries = 0; tries < 60 && equations.length < k + 2; tries++) {
        const tokens = randomEquation(k, level, rng);
        if (new Set(symbolsOf(tokens)).size < 2) continue;
        const result = evaluate(tokens, values);
        if (!okResult(result) || equations.some(sameAs({ tokens, result }))) continue;
        equations.push({ tokens, result });
        if (equations.length >= k && countSolutions(k, equations) === 1) break;
      }
      // Every picture must be in a sum.
      const used = new Set(equations.flatMap((e) => symbolsOf(e.tokens)));
      if (used.size < k || countSolutions(k, equations) !== 1) continue;
    } else {
      let fine = true;
      for (let i = 0; i < k && fine; i++) {
        let made = null;
        for (let tries = 0; tries < 40 && !made; tries++) {
          const tokens = chainEquation(i, values, level, rng);
          const result = evaluate(tokens, values);
          if (okResult(result) && countSolutions(i + 1, [...equations, { tokens, result }]) === 1) made = { tokens, result };
        }
        if (made) equations.push(made);
        else fine = false;
      }
      if (!fine) continue;
    }
    return { pictures, values, equations, codeRow, problems };
  }
  problems.push({ level: "error", code: "ps-impossible" });
  return { ...empty, problems };
}
