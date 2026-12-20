// Fold the cube: a cube net (the flat pattern of a cube) with the message
// split over four of its faces. On the flat page the pieces are scattered and
// turned every which way; folded, they run around the cube the right way up,
// starting at the face with the star.
//
// How folding is worked out. The net lies printed side down and every square
// folds up around the first one, so the printed side ends up outside. Each
// square gets a frame in 3D: O, the corner where the square's paper (u, v) is
// (0, 0); A and B, where paper +u (right) and +v (down) go; N, the outward
// side. Folding over an edge turns the neighbour up by a right angle towards
// the inside of the cube (−N).
import { mulberry32 } from "../numberpuzzle/sudoku.js";

// The 11 nets of a cube, as [column, row] squares.
export const NETS = [
  [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2]],
  [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]],
  [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [2, 2]],
  [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [3, 2]],
  [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]],
  [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [2, 2]],
  [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [1, 2]],
  [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [2, 2]],
  [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [3, 2]],
  [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]],
  [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1], [4, 1]],
];

const add = (a, b) => a.map((x, i) => x + b[i]);
const sub = (a, b) => a.map((x, i) => x - b[i]);
const neg = (a) => a.map((x) => -x);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const same = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 1e-9);
const key = (p) => p.map((x) => Math.round(x)).join(",");

// The four neighbours of a square, and how its frame becomes theirs.
const STEPS = [
  { dc: 1, dr: 0, fold: ({ O, A, B, N }) => ({ O: add(O, A), A: neg(N), B }) },
  { dc: -1, dr: 0, fold: ({ O, B, N }) => ({ O: sub(O, N), A: N, B }) },
  { dc: 0, dr: 1, fold: ({ O, A, B, N }) => ({ O: add(O, B), A, B: neg(N) }) },
  { dc: 0, dr: -1, fold: ({ O, A, N }) => ({ O: sub(O, N), A, B: N }) },
];
const withN = (f) => ({ ...f, N: neg(cross(f.A, f.B)) });

/** Each square's frame once the net is folded. */
export function fold(net) {
  const at = new Map(net.map(([c, r], i) => [`${c},${r}`, i]));
  const frames = new Array(net.length);
  frames[0] = withN({ O: [1, 1, 0], A: [-1, 0, 0], B: [0, -1, 0] });
  const queue = [0];
  while (queue.length) {
    const i = queue.shift();
    const [c, r] = net[i];
    for (const s of STEPS) {
      const j = at.get(`${c + s.dc},${r + s.dr}`);
      if (j == null || frames[j]) continue;
      frames[j] = withN(s.fold(frames[i]));
      queue.push(j);
    }
  }
  return frames;
}

// A square's four edges on paper, and where they are on the cube.
const EDGES = [
  { side: "top", a: [0, 0], b: [1, 0], dc: 0, dr: -1 },
  { side: "right", a: [1, 0], b: [1, 1], dc: 1, dr: 0 },
  { side: "bottom", a: [0, 1], b: [1, 1], dc: 0, dr: 1 },
  { side: "left", a: [0, 0], b: [0, 1], dc: -1, dr: 0 },
];
const point = (f, [u, v]) => add(add(f.O, f.A.map((x) => x * u)), f.B.map((x) => x * v));

/**
 * The cut edges that meet when folded, in pairs: [{ i, side }, { j, side }].
 * Each pair is glued (one of them gets a flap); the other edges are folds.
 */
export function gluePairs(net, frames) {
  const at = new Set(net.map(([c, r]) => `${c},${r}`));
  const free = [];
  net.forEach(([c, r], i) => {
    for (const e of EDGES) {
      if (at.has(`${c + e.dc},${r + e.dr}`)) continue;
      const ends = [key(point(frames[i], e.a)), key(point(frames[i], e.b))].sort().join("|");
      free.push({ i, side: e.side, ends });
    }
  });
  const pairs = [];
  const seen = new Map();
  for (const e of free) {
    if (seen.has(e.ends)) pairs.push([seen.get(e.ends), e]);
    else seen.set(e.ends, e);
  }
  return pairs;
}

// Which way, on paper, a face's content must point so it stands upright when
// `top` is up: 0 (paper up), 90 (paper right), 180, 270 degrees clockwise.
function turnFor(f, top) {
  if (same(top, neg(f.B))) return 0;
  if (same(top, f.A)) return 90;
  if (same(top, f.B)) return 180;
  return 270;
}

const AXES = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];

/** Split a message into four pieces, as even as can be, keeping its letters' order. */
export function splitFour(text) {
  const chars = [...text];
  const out = [];
  let start = 0;
  for (let k = 0; k < 4; k++) {
    const size = Math.floor(chars.length / 4) + (k < chars.length % 4 ? 1 : 0);
    out.push(chars.slice(start, start + size).join(""));
    start += size;
  }
  return out;
}

export const MAX_CHARS = 12;
// Glue flaps reach this far (in squares) beyond the net on paper.
export const NET_MARGIN = 0.32;

/**
 * planCube({ message, rtl, seed, decoys }) → { net, faces, pairs, problems }.
 * faces[i] (one per square of the net): { text, turn, order (1–4 or 0),
 * star, role: "belt" | "top" | "bottom" }.
 */
export function planCube({ message = "", rtl = false, seed = 1, decoys = false, alphabet = "" }) {
  const problems = [];
  const text = String(message).replace(/\s+/g, "");
  if (!text) problems.push({ level: "error", code: "cube-no-message" });
  if ([...text].length > MAX_CHARS) problems.push({ level: "error", code: "cube-too-long", max: MAX_CHARS });
  if (problems.length) return { net: [], faces: [], pairs: [], problems };
  if ([...text].length < 4) problems.push({ level: "warning", code: "cube-short" });

  const rng = mulberry32(seed * 2654435761 + 11);
  // The 3–3 and 2–2–2 nets and others with no straight row of four are the
  // most puzzling; the plain ones turn up less often.
  const net = NETS[Math.floor(rng() * NETS.length)];
  const frames = fold(net);

  // Choose which way is up so the word's faces are least in a row on paper.
  let best = null;
  for (const top of AXES) {
    const belt = frames.map((f, i) => i).filter((i) => Math.abs(frames[i].N.reduce((s, x, k) => s + x * top[k], 0)) < 1e-9);
    // Around the cube: the next face is on the reader's right (left for right-to-left).
    const ring = [belt[0]];
    while (ring.length < 4) {
      const f = frames[ring[ring.length - 1]];
      const right = cross(neg(f.N), top);
      const next = rtl ? neg(right) : right;
      ring.push(belt.find((i) => same(frames[i].N, next)));
    }
    const turns = ring.map((i) => turnFor(frames[i], top));
    let easy = 0;
    for (let k = 0; k < 4; k++) {
      const [i, j] = [ring[k], ring[(k + 1) % 4]];
      const touching = Math.abs(net[i][0] - net[j][0]) + Math.abs(net[i][1] - net[j][1]) === 1;
      if (touching && turns[k] === turns[(k + 1) % 4]) easy++;
      if (turns[k] === 0) easy += 0.25;
    }
    const score = easy + rng() * 0.1;
    if (!best || score < best.score) best = { top, ring, turns, score };
  }

  // Start the message at a random face of the ring.
  const shift = Math.floor(rng() * 4);
  const ring = [...best.ring.slice(shift), ...best.ring.slice(0, shift)];
  const pieces = splitFour(text);
  const faces = frames.map((f) => {
    const up = f.N.reduce((s, x, k) => s + x * best.top[k], 0);
    return { text: "", turn: turnFor(f, best.top), order: 0, star: false, role: up > 0.5 ? "top" : up < -0.5 ? "bottom" : "belt" };
  });
  ring.forEach((i, k) => Object.assign(faces[i], { text: pieces[k], order: k + 1, star: k === 0 }));
  if (decoys && alphabet) {
    const letters = [...alphabet];
    for (const f of faces)
      if (f.role !== "belt") f.text = Array.from({ length: Math.max(1, [...pieces[0]].length) }, () => letters[Math.floor(rng() * letters.length)]).join("");
  }

  // A flap on one edge of each glued pair: the one with more room on paper.
  const pairs = gluePairs(net, frames).map(([a, b]) => {
    const flapAt = (e) => {
      const [c, r] = net[e.i];
      const d = EDGES.find((x) => x.side === e.side);
      return [c + d.dc, r + d.dr];
    };
    const crowd = (e) => {
      const [c, r] = flapAt(e);
      return net.filter(([x, y]) => Math.abs(x - c) + Math.abs(y - r) === 1).length;
    };
    return crowd(a) <= crowd(b) ? { flap: a, other: b } : { flap: b, other: a };
  });
  return { net, faces, pairs, top: best.top, problems };
}
