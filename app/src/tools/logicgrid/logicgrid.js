// Logic grid ("who / what / where") puzzle. The first category is the
// subject (e.g. the climbers); every other category is matched one to one
// with it. A hidden solution is drawn, then clues that are true for it are
// picked until exactly one solution fits them all, and finally every clue
// that isn't needed is dropped again. The solver is plain brute force over
// every possible matching: with at most 4 categories of 5 items that is
// 120³ ≈ 1.7 million candidates, small enough to keep each clue as a bitset.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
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

const HEBREW = /[\u0590-\u05FF]/;

/**
 * "Name: item, item, item" per line. A line without a colon is a list of
 * items with no category name.
 */
export function parseCategories(text) {
  return String(text || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const m = line.match(/^([^:：]*)[:：](.*)$/);
      const name = m ? m[1].trim() : "";
      const items = (m ? m[2] : line)
        .split(/[,،;|]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      return { name, items };
    });
}

function permutations(n) {
  const out = [];
  const used = Array(n).fill(false);
  const cur = [];
  const rec = () => {
    if (cur.length === n) return out.push([...cur]);
    for (let v = 0; v < n; v++) {
      if (used[v]) continue;
      used[v] = true;
      cur.push(v);
      rec();
      cur.pop();
      used[v] = false;
    }
  };
  rec();
  return out;
}

/**
 * Every possible matching of m categories of n items. A solution is one
 * permutation per category after the first: perms[p][s] is the item of that
 * category that goes with subject s.
 */
export function makeSpace(m, n, ordered = -1) {
  const perms = permutations(n);
  const inv = perms.map((p) => {
    const q = Array(n);
    p.forEach((v, i) => (q[v] = i));
    return q;
  });
  const P = perms.length;
  return { m, n, ordered, perms, inv, P, N: P ** (m - 1) };
}

/** Solution number → permutation index per category (index 0 unused). */
export function decode(space, idx, out = Array(space.m).fill(0)) {
  for (let k = space.m - 1; k >= 1; k--) {
    out[k] = idx % space.P;
    idx = Math.floor(idx / space.P);
  }
  return out;
}

export function encode(space, pidx) {
  let idx = 0;
  for (let k = 1; k < space.m; k++) idx = idx * space.P + pidx[k];
  return idx;
}

const subjOf = (space, pidx, [cat, item]) => (cat === 0 ? item : space.inv[pidx[cat]][item]);
const ordOf = (space, pidx, s) => (space.ordered === 0 ? s : space.perms[pidx[space.ordered]][s]);

/** Is the clue true for this solution? */
export function holds(space, pidx, clue) {
  const sa = subjOf(space, pidx, clue.a);
  const sb = subjOf(space, pidx, clue.b);
  switch (clue.type) {
    case "same":
      return sa === sb;
    case "not":
      return sa !== sb;
    case "either":
      return sa === sb || sa === subjOf(space, pidx, clue.c);
    case "before":
      return sa !== sb && ordOf(space, pidx, sa) < ordOf(space, pidx, sb);
    case "next":
      return ordOf(space, pidx, sa) === ordOf(space, pidx, sb) + 1;
    default:
      return false;
  }
}

/** Brute force: every solution (as numbers) that fits all the clues. */
export function solveAll(space, clues, limit = Infinity) {
  const found = [];
  const pidx = Array(space.m).fill(0);
  for (let idx = 0; idx < space.N; idx++) {
    decode(space, idx, pidx);
    if (clues.every((c) => holds(space, pidx, c))) {
      found.push(idx);
      if (found.length >= limit) break;
    }
  }
  return found;
}

/** The last category a clue depends on (the order of assignment in countSolutions). */
function lastCat(space, clue) {
  let k = Math.max(clue.a[0], clue.b[0], clue.c ? clue.c[0] : 0);
  if (clue.type === "before" || clue.type === "next") k = Math.max(k, space.ordered);
  return k;
}

/**
 * How many solutions fit the clues, counting no further than `limit`.
 * Backtracking: categories are fixed one at a time and each clue is checked
 * as soon as every category it mentions is fixed.
 */
export function countSolutions(space, clues, limit = 2) {
  const byCat = Array.from({ length: space.m }, () => []);
  for (const c of clues) byCat[lastCat(space, c)].push(c);
  if (byCat[0].some((c) => !holds(space, [0], c))) return 0;
  const pidx = Array(space.m).fill(0);
  let count = 0;
  const rec = (k) => {
    if (k === space.m) return ++count >= limit;
    for (let p = 0; p < space.P; p++) {
      pidx[k] = p;
      if (byCat[k].every((c) => holds(space, pidx, c)) && rec(k + 1)) return true;
    }
    return false;
  };
  rec(1);
  return count;
}

/** Every clue that is true for the hidden solution. */
function candidateClues(space, pidx, skipPair) {
  const { m, n, ordered } = space;
  const out = [];
  const item = (cat, s) => (cat === 0 ? s : space.perms[pidx[cat]][s]);
  const isSkip = (a, b) =>
    skipPair &&
    ((a[0] === skipPair[0][0] && a[1] === skipPair[0][1] && b[0] === skipPair[1][0] && b[1] === skipPair[1][1]) ||
      (b[0] === skipPair[0][0] && b[1] === skipPair[0][1] && a[0] === skipPair[1][0] && a[1] === skipPair[1][1]));
  for (let ca = 0; ca < m; ca++) {
    for (let cb = ca + 1; cb < m; cb++) {
      for (let ia = 0; ia < n; ia++) {
        for (let ib = 0; ib < n; ib++) {
          const a = [ca, ia];
          const b = [cb, ib];
          const same = subjOf(space, pidx, a) === subjOf(space, pidx, b);
          if (same && !isSkip(a, b)) out.push({ type: "same", a, b });
          if (!same) out.push({ type: "not", a, b });
        }
      }
    }
  }
  // Either B or C goes with A (exactly one of them does).
  for (let ca = 0; ca < m; ca++) {
    for (let ia = 0; ia < n; ia++) {
      const s = subjOf(space, pidx, [ca, ia]);
      for (let cb = 0; cb < m; cb++) {
        if (cb === ca) continue;
        const right = item(cb, s);
        for (let wrong = 0; wrong < n; wrong++) {
          if (wrong === right) continue;
          out.push({ type: "either", a: [ca, ia], b: [cb, right], c: [cb, wrong] });
        }
      }
    }
  }
  if (ordered >= 0) {
    const ord = (s) => ordOf(space, pidx, s);
    const items = [];
    for (let c = 0; c < m; c++) if (c !== ordered) for (let i = 0; i < n; i++) items.push([c, i]);
    for (const a of items) {
      for (const b of items) {
        const sa = subjOf(space, pidx, a);
        const sb = subjOf(space, pidx, b);
        if (sa === sb) continue;
        if (ord(sa) < ord(sb)) out.push({ type: "before", a, b });
        if (ord(sa) === ord(sb) + 1) out.push({ type: "next", a, b });
      }
    }
  }
  return out;
}

const WEIGHTS = {
  easy: { same: 3, not: 1, either: 1, before: 1, next: 1 },
  medium: { same: 1, not: 1.2, either: 1.6, before: 1.6, next: 1.2 },
  hard: { same: 0.3, not: 1, either: 2, before: 2, next: 1.6 },
};

/** Clue texts. A and B are item names; catO is the ordered category's name. */
const TEXT = {
  he: {
    same: ({ a, b }) => `${a} ו־${b} הולכים יחד.`,
    not: ({ a, b }) => `${a} ו־${b} לא הולכים יחד.`,
    either: ({ a, b, c }) => `${b} או ${c} – אחד מהם הולך יחד עם ${a}.`,
    before: ({ a, b, o }) => (o ? `לפי ${o}: ${a} לפני ${b}.` : `${a} לפני ${b}.`),
    next: ({ a, b, o }) => (o ? `לפי ${o}: ${a} מיד אחרי ${b}.` : `${a} מיד אחרי ${b}.`),
  },
  en: {
    same: ({ a, b }) => `${a} goes with ${b}.`,
    not: ({ a, b }) => `${a} does not go with ${b}.`,
    either: ({ a, b, c }) => `${a} goes with either ${b} or ${c}.`,
    before: ({ a, b, o }) => (o ? `By ${o.toLowerCase()}: ${a} comes before ${b}.` : `${a} comes before ${b}.`),
    next: ({ a, b, o }) => (o ? `By ${o.toLowerCase()}: ${a} comes right after ${b}.` : `${a} comes right after ${b}.`),
  },
  // "Va con" needs no agreement, whatever the gender or number of the items.
  es: {
    same: ({ a, b }) => `${a} va con ${b}.`,
    not: ({ a, b }) => `${a} no va con ${b}.`,
    either: ({ a, b, c }) => `${a} va con ${b} o con ${c}.`,
    before: ({ a, b, o }) => (o ? `Por ${o.toLowerCase()}: ${a} va antes que ${b}.` : `${a} va antes que ${b}.`),
    next: ({ a, b, o }) => (o ? `Por ${o.toLowerCase()}: ${a} va justo después de ${b}.` : `${a} va justo después de ${b}.`),
  },
};

export function clueText(clue, cats, code, ordered = -1) {
  const name = ([c, i]) => cats[c].items[i];
  const o = ordered >= 0 ? cats[ordered].name : "";
  const tpl = TEXT[code] || TEXT.en;
  return tpl[clue.type]({ a: name(clue.a), b: name(clue.b), c: clue.c ? name(clue.c) : "", o });
}

/**
 * Plan the puzzle.
 * categories: text, one "Name: item, item, …" per line (the first is the subject).
 * ordered: index of a category whose items are in order (times, places), or -1.
 * answer: "none" | "question" (which item of askCat goes with subject askItem)
 *         | "code" (for each subject in list order, the number of its item in codeCat).
 */
export function planLogicGrid({
  categories = "",
  ordered = -1,
  level = "medium",
  answer = "none",
  askItem = 0,
  askCat = 1,
  codeCat = 1,
  seed = 1,
}) {
  const problems = [];
  const cats = parseCategories(categories);
  const m = cats.length;
  if (m < 3 || m > 4) problems.push({ level: "error", code: "lg-cat-count", count: m });
  const n = cats[0]?.items.length || 0;
  if (cats.some((c) => c.items.length !== n)) problems.push({ level: "error", code: "lg-uneven" });
  else if (n < 3 || n > 5) problems.push({ level: "error", code: "lg-item-count", count: n });
  const all = cats.flatMap((c) => c.items);
  const dupes = all.filter((w, i) => all.indexOf(w) !== i);
  if (dupes.length) problems.push({ level: "error", code: "lg-duplicate", items: [...new Set(dupes)].join(", ") });
  if (problems.length) return { problems, cats };

  ordered = parseInt(ordered, 10);
  if (!(ordered >= 0 && ordered < m)) ordered = -1;
  askItem = Math.min(Math.max(0, parseInt(askItem, 10) || 0), n - 1);
  askCat = Math.min(Math.max(1, parseInt(askCat, 10) || 1), m - 1);
  codeCat = Math.min(Math.max(1, parseInt(codeCat, 10) || 1), m - 1);
  const rtl = HEBREW.test(all.join("") + cats.map((c) => c.name).join(""));
  const rng = mulberry32(seed * 104729 + 17);
  const space = makeSpace(m, n, ordered);

  // The hidden solution.
  const pidx = [0, ...Array.from({ length: m - 1 }, () => Math.floor(rng() * space.P))];
  const itemOf = (cat, s) => (cat === 0 ? s : space.perms[pidx[cat]][s]);

  // A question must not be answered outright by a single clue.
  const skipPair = answer === "question" ? [[0, askItem], [askCat, itemOf(askCat, askItem)]] : null;
  const cands = candidateClues(space, pidx, skipPair);
  const weights = WEIGHTS[level] || WEIGHTS.medium;
  const perType = {};
  for (const c of cands) perType[c.type] = (perType[c.type] || 0) + 1;
  // Weighted shuffle: each type gets its share regardless of how many it has.
  const ordered_ = cands
    .map((c) => ({ c, key: Math.pow(rng(), perType[c.type] / weights[c.type]) }))
    .sort((x, y) => y.key - x.key)
    .map((x) => x.c);

  let alive = new Int32Array(space.N);
  for (let i = 0; i < space.N; i++) alive[i] = i;
  const chosen = [];
  const tmp = Array(m).fill(0);
  for (const clue of ordered_) {
    if (alive.length <= 1) break;
    let keep = 0;
    const next = new Int32Array(alive.length);
    for (let i = 0; i < alive.length; i++) {
      decode(space, alive[i], tmp);
      if (holds(space, tmp, clue)) next[keep++] = alive[i];
    }
    if (keep < alive.length) {
      chosen.push(clue);
      alive = next.subarray(0, keep);
    }
  }
  if (alive.length !== 1) return { problems: [{ level: "error", code: "lg-no-unique" }], cats };

  // Drop every clue that isn't needed. Easy puzzles try the indirect clues
  // first (so the direct ones stay); hard ones try the direct ones first.
  const order = shuffle(chosen.map((_, i) => i), rng).sort((x, y) => {
    const d = (c) => (chosen[c].type === "same" ? 1 : 0);
    return level === "hard" ? d(y) - d(x) : level === "easy" ? d(x) - d(y) : 0;
  });
  let kept = [...chosen];
  for (const i of order) {
    const rest = kept.filter((c) => c !== chosen[i]);
    if (rest.length && countSolutions(space, rest) === 1) kept = rest;
  }
  const clues = kept.map((c) => ({ ...c, needed: true }));

  // Easy: a few direct clues more, as a head start (they aren't needed).
  if (level === "easy") {
    const extra = shuffle(
      cands.filter((c) => c.type === "same" && !clues.some((k) => k.type === "same" && k.a + "" === c.a + "" && k.b + "" === c.b + "")),
      rng,
    ).slice(0, Math.ceil(n / 2));
    for (const c of extra) clues.push({ ...c, needed: false });
  }
  const finalClues = shuffle(clues, rng).map((c, i) => ({
    ...c,
    number: i + 1,
    text: { he: clueText(c, cats, "he", ordered), en: clueText(c, cats, "en", ordered), es: clueText(c, cats, "es", ordered) },
  }));

  // Table of the solution: per subject, the item index in every category.
  const solution = Array.from({ length: n }, (_, s) => Array.from({ length: m }, (_, c) => itemOf(c, s)));
  const result = {
    problems,
    cats,
    m,
    n,
    rtl,
    ordered,
    pidx,
    index: alive[0],
    solution,
    clues: finalClues,
    answer: null,
  };
  if (answer === "question") {
    result.answer = { type: "question", item: askItem, cat: askCat, value: cats[askCat].items[itemOf(askCat, askItem)] };
  } else if (answer === "code") {
    const digits = solution.map((row) => row[codeCat] + 1).join("");
    result.answer = { type: "code", cat: codeCat, value: digits };
  }
  return result;
}

/**
 * The classic grid: categories 1…m-1 across the top, the subject and then
 * m-1 … 2 down the side; block (row i, column j) exists when i + j ≤ m - 2.
 */
export function gridBlocks(m) {
  const cols = Array.from({ length: m - 1 }, (_, j) => j + 1);
  const rows = [0, ...Array.from({ length: m - 2 }, (_, i) => m - 1 - i)];
  const blocks = [];
  rows.forEach((rc, i) => cols.forEach((cc, j) => i + j <= m - 2 && blocks.push({ i, j, rowCat: rc, colCat: cc })));
  return { rows, cols, blocks };
}

/** Rough printed width of a label, in mm, at a font size in mm. */
export const textWidth = (text, font) => [...String(text)].length * font * 0.56;

/**
 * The grid's size in mm for a cell size and a label font size (both mm):
 * a band for the category names, room for the longest item names, then the
 * (m-1) × (m-1) blocks of n cells.
 */
export function gridSize({ cats, m, n }, cell, font) {
  const { rows, cols } = gridBlocks(m);
  const longest = (list) => Math.max(...list.flatMap((c) => cats[c].items.map((it) => textWidth(it, font))));
  const band = font * 1.8;
  const labelW = longest(rows) + font * 1.1;
  const labelH = longest(cols) + font * 1.1;
  const blocks = (m - 1) * n * cell;
  return { band, labelW, labelH, W: band + labelW + blocks, H: band + labelH + blocks };
}
