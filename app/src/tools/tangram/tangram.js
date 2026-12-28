// Tangram silhouettes: an outline to fill with all seven tangram pieces.
// Some spots of the outline carry a mark ①②③…; each kind of piece has a
// digit (the two large triangles share one, as do the two small ones), and
// the digits of the pieces that cover the marks, in order, are the code. The
// outline is grown from the pieces themselves, on the grid of small
// triangles (pieces.js), then every way to fill it there is counted: a mark
// only goes where the same kind of piece lies in every one of them, so
// whichever way the players fill it, the code is the same. Pieces may be
// turned and flipped, as wooden ones can.
import { mulberry32 } from "../lettermaze/maze.js";
import { sheetGeometry } from "../../print/paper.js";
import { KIND, KINDS, NAMES, ORIENT } from "./pieces.js";

export { KIND, KINDS, NAMES, PIECES } from "./pieces.js";
export const MAX_DIGITS = KINDS.length; // a digit for each kind of piece

/**
 * How many unit squares the outline may take on a page: it shares its page
 * with the title, the rules and the pieces' digits. unit: a unit square's
 * side in mm (the classic square of seven pieces is 4 units a side).
 */
export function shapeBounds(paper = "A4", unitMm = 25) {
  const f = sheetGeometry(paper);
  const unit = Math.max(8, Math.min(50, +unitMm || 25));
  const reserved = { A4: 100, A5: 78, A6: 60 }[f.paper] ?? 100;
  return {
    unit,
    cols: Math.max(1, Math.floor((f.frameW - 2 * f.mark - 2) / unit)),
    rows: Math.max(1, Math.floor((f.frameH - reserved) / unit)),
  };
}

const key = (r, c, t) => `${r},${c},${t}`;
// The small triangles that share a side with this one.
export function neighbours([r, c, t]) {
  const near = [[r, c, (t + 1) % 4], [r, c, (t + 3) % 4]];
  if (t === 0) near.push([r - 1, c, 2]);
  if (t === 1) near.push([r, c + 1, 3]);
  if (t === 2) near.push([r + 1, c, 0]);
  if (t === 3) near.push([r, c - 1, 1]);
  return near;
}

/** Grow an outline from the pieces, each laid touching the last ones, as compact as it can. */
function grow(names, rng, maxCols, maxRows) {
  const placed = [];
  const taken = new Set();
  let box = null;
  for (const name of names) {
    const options = [];
    for (const o of ORIENT[name]) {
      const oh = Math.max(...o.map(([r]) => r));
      const ow = Math.max(...o.map(([, c]) => c));
      if (!box) {
        if (ow < maxCols && oh < maxRows) options.push({ tris: o, score: 0 });
        continue;
      }
      for (let dr = box.r1 - maxRows + 1; dr <= box.r0 + maxRows - 1 - oh; dr++) {
        for (let dc = box.c1 - maxCols + 1; dc <= box.c0 + maxCols - 1 - ow; dc++) {
          const tris = o.map(([r, c, t]) => [r + dr, c + dc, t]);
          if (tris.some((x) => taken.has(key(...x)))) continue;
          const r0 = Math.min(box.r0, dr);
          const r1 = Math.max(box.r1, dr + oh);
          const c0 = Math.min(box.c0, dc);
          const c1 = Math.max(box.c1, dc + ow);
          if (r1 - r0 + 1 > maxRows || c1 - c0 + 1 > maxCols) continue;
          let touch = 0;
          for (const x of tris) for (const y of neighbours(x)) if (taken.has(key(...y))) touch++;
          if (!touch) continue;
          options.push({ tris, score: touch * 0.5 - 0.35 * (r1 - r0 + 1) * (c1 - c0 + 1) + rng() * 4 });
        }
      }
    }
    if (!options.length) return null;
    options.sort((a, b) => b.score - a.score);
    const pick = options[Math.floor(rng() * Math.min(4, options.length))];
    placed.push({ name, tris: pick.tris });
    for (const x of pick.tris) taken.add(key(...x));
    const rs = pick.tris.map(([r]) => r);
    const cs = pick.tris.map(([, c]) => c);
    box = box
      ? { r0: Math.min(box.r0, ...rs), r1: Math.max(box.r1, ...rs), c0: Math.min(box.c0, ...cs), c1: Math.max(box.c1, ...cs) }
      : { r0: Math.min(...rs), r1: Math.max(...rs), c0: Math.min(...cs), c1: Math.max(...cs) };
  }
  return placed.map((p) => ({ name: p.name, tris: p.tris.map(([r, c, t]) => [r - box.r0, c - box.c0, t]) }));
}

/** Does the outline enclose empty triangles? (A hole would give the shape away.) */
function hasHole(tris) {
  const set = new Set(tris.map((x) => key(...x)));
  const rows = Math.max(...tris.map(([r]) => r)) + 1;
  const cols = Math.max(...tris.map(([, c]) => c)) + 1;
  const out = new Set();
  const stack = [[-1, -1, 0]];
  out.add(key(-1, -1, 0));
  while (stack.length) {
    const x = stack.pop();
    for (const y of neighbours(x)) {
      const [r, c] = y;
      if (r < -1 || c < -1 || r > rows || c > cols) continue;
      const k = key(...y);
      if (out.has(k) || set.has(k)) continue;
      out.add(k);
      stack.push(y);
    }
  }
  return (rows + 2) * (cols + 2) * 4 - out.size - set.size > 0;
}

/**
 * Every way to fill the outline with the seven pieces, up to cap (alike
 * pieces swapped count once). Returns { count, first, agree }: first is one
 * filling (the piece index of each triangle, in the outline's order),
 * agree[i] whether every filling found puts the same kind of piece on
 * triangle i. count === cap means there may be more.
 */
export function solve(tris, names = NAMES, cap = 400) {
  const PAD = 5; // wider than any piece, so no offset wraps round a row
  const rows = Math.max(...tris.map(([r]) => r)) + 1 + 2 * PAD;
  const cols = Math.max(...tris.map(([, c]) => c)) + 1 + 2 * PAD;
  const idx = (r, c, t) => ((r + PAD) * cols + (c + PAD)) * 4 + t;
  const grid = new Int8Array(rows * cols * 4).fill(-2);
  const at = tris.map(([r, c, t]) => idx(r, c, t));
  for (const g of at) grid[g] = -1;
  const order = at.slice().sort((a, b) => a - b);
  const near = new Map(tris.map(([r, c, t], i) => [at[i], neighbours([r, c, t]).map(([a, b, d]) => idx(a, b, d))]));
  const kinds = names.map((n) => KIND[n]);
  // An alike piece only after its twin, so a filling isn't counted twice.
  const twin = names.map((n, p) => names.findIndex((m, q) => q < p && KIND[m] === KIND[n]));
  const used = new Array(names.length).fill(false);
  const orient = names.map((n) =>
    ORIENT[n].map((o) => {
      const [r0, c0, t0] = o[0];
      const base = idx(r0, c0, t0);
      return o.map(([r, c, t]) => idx(r, c, t) - base);
    }),
  );
  const seen = new Int32Array(grid.length);
  let stamp = 0;
  const stack = new Int32Array(grid.length);
  // Every empty area must hold a whole number of small pieces (4 triangles).
  const areasFit = () => {
    stamp++;
    for (const g of order) {
      if (grid[g] !== -1 || seen[g] === stamp) continue;
      let size = 0;
      let top = 0;
      stack[top++] = g;
      seen[g] = stamp;
      while (top) {
        const x = stack[--top];
        size++;
        for (const y of near.get(x)) {
          if (grid[y] === -1 && seen[y] !== stamp) {
            seen[y] = stamp;
            stack[top++] = y;
          }
        }
      }
      if (size % 4) return false;
    }
    return true;
  };
  let count = 0;
  let first = null;
  let agree = null;
  const go = (from) => {
    let k = from;
    while (k < order.length && grid[order[k]] !== -1) k++;
    if (k === order.length) {
      count++;
      const now = at.map((g) => grid[g]);
      if (!first) {
        first = now;
        agree = first.map(() => true);
      } else {
        for (let i = 0; i < now.length; i++) if (kinds[now[i]] !== kinds[first[i]]) agree[i] = false;
      }
      return;
    }
    const g = order[k];
    for (let p = 0; p < names.length; p++) {
      if (used[p] || (twin[p] >= 0 && !used[twin[p]])) continue;
      for (const o of orient[p]) {
        let fits = true;
        for (const d of o) {
          if (grid[g + d] !== -1) {
            fits = false;
            break;
          }
        }
        if (!fits) continue;
        for (const d of o) grid[g + d] = p;
        used[p] = true;
        if (areasFit()) go(k + 1);
        used[p] = false;
        for (const d of o) grid[g + d] = -1;
        if (count >= cap) return;
      }
    }
  };
  go(0);
  return { count, first, agree };
}

const shuffle = (list, rng) => {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/**
 * Plan a silhouette.
 * settings: { code: digits (up to 5), seed, paper, unit: a unit square's side in mm }
 * Returns { rows, cols: the outline's size in unit squares,
 *   tris: its small triangles [r, c, t],
 *   pieces: [{ name, kind, digit, tris }] (one filling, for the answer key),
 *   digits: { kind: digit },
 *   marks: [{ x, y, n, kind, big }] (x, y in units; big: in the middle of a
 *     square the same piece covers whole, else in a small triangle; n from 1,
 *     in reading order), ways: how many fillings, code, bounds, problems }.
 */
export function planTangram({ code = "", seed = 1, paper = "A4", unit = 25 } = {}) {
  const problems = [];
  const digits = String(code).replace(/\D/g, "");
  if (String(code).replace(/\s/g, "") !== digits) problems.push({ level: "warning", code: "tg-only-digits" });
  const bounds = shapeBounds(paper, unit);
  if (!digits) problems.push({ level: "error", code: "tg-no-code" });
  else if (digits.length > MAX_DIGITS) problems.push({ level: "error", code: "tg-too-long", max: MAX_DIGITS });
  const empty = { rows: 0, cols: 0, tris: [], pieces: [], digits: {}, marks: [], ways: 0, code: digits, bounds, problems };
  if (problems.some((p) => p.level === "error")) return empty;
  if (bounds.rows < 4 || bounds.cols < 4 || bounds.rows * bounds.cols < 24) {
    problems.push({ level: "error", code: "tg-too-big" });
    return empty;
  }

  const rng = mulberry32(Math.max(1, parseInt(seed, 10) || 1) * 7919 + 101);
  const CAP = 150;
  for (let attempt = 0; attempt < 120; attempt++) {
    // The big pieces first: the small ones then fill the corners.
    const names = [...shuffle(["L1", "L2"], rng), ...shuffle(["M", "Q", "P"], rng), ...shuffle(["S1", "S2"], rng)];
    const grown = grow(names, rng, Math.min(bounds.cols, 8), Math.min(bounds.rows, 8));
    if (!grown) continue;
    const tris = grown.flatMap((p) => p.tris);
    if (hasHole(tris)) continue;
    const { count, first, agree } = solve(tris, NAMES, CAP);
    if (!first || count >= CAP) continue;
    // Triangles the same kind of piece covers in every filling, by kind.
    const kindOf = (i) => KIND[NAMES[first[i]]];
    const forced = new Map();
    first.forEach((p, i) => {
      if (!agree[i]) return;
      const k = kindOf(i);
      if (!forced.has(k)) forced.set(k, []);
      forced.get(k).push(i);
    });
    if (forced.size < digits.length) continue;
    const chosen = shuffle([...forced.keys()], rng).slice(0, digits.length);
    // A spot for each chosen kind: a whole square of it if there is one (the
    // mark goes in its middle, roomy), else a small triangle.
    const byKey = new Map(tris.map((x, i) => [key(...x), i]));
    const spots = chosen.map((k) => {
      const list = shuffle(forced.get(k), rng);
      const whole = list.find((i) => {
        const [r, c] = tris[i];
        return [0, 1, 2, 3].every((t) => {
          const j = byKey.get(key(r, c, t));
          return j != null && agree[j] && kindOf(j) === k;
        });
      });
      if (whole != null) return { x: tris[whole][1] + 0.5, y: tris[whole][0] + 0.5, kind: k, big: true };
      const [r, c, t] = tris[list[0]];
      const C = [[0.5, 0.25], [0.75, 0.5], [0.5, 0.75], [0.25, 0.5]][t];
      return { x: c + C[0], y: r + C[1], kind: k, big: false };
    });
    spots.sort((a, b) => a.y - b.y || a.x - b.x);
    // Digits: the marked kinds carry the code's, the others any.
    const digitOf = {};
    spots.forEach((s, n) => (digitOf[s.kind] = digits[n]));
    for (const k of KINDS) if (digitOf[k] == null) digitOf[k] = String(Math.floor(rng() * 10));
    const pieceTris = NAMES.map(() => []);
    first.forEach((p, i) => pieceTris[p].push(tris[i]));
    const rows = Math.max(...tris.map(([r]) => r)) + 1;
    const cols = Math.max(...tris.map(([, c]) => c)) + 1;
    if (count > 1) problems.push({ level: "info", code: "tg-ways", ways: count });
    return {
      rows,
      cols,
      tris,
      pieces: NAMES.map((n, p) => ({ name: n, kind: KIND[n], digit: digitOf[KIND[n]], tris: pieceTris[p] })),
      digits: digitOf,
      marks: spots.map((s, n) => ({ ...s, n: n + 1 })),
      ways: count,
      code: digits,
      bounds,
      problems,
    };
  }
  problems.push({ level: "error", code: "tg-no-shape" });
  return empty;
}
