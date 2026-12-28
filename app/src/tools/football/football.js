// The league table: a small tournament where every team played every other
// once. Players get the final table (points and goals, and maybe wins,
// draws and losses) and work back to the scores of some matches; those
// scores, digit by digit, are the code. The studio checks every set of
// results that fits the table, so the asked scores have one answer only.
import { mulberry32 } from "../lettermaze/maze.js";

/** The teams' names until the organisers give their own. */
export const TEAM_NAMES = {
  he: ["אדומים", "כחולים", "ירוקים", "צהובים"],
  en: ["Reds", "Blues", "Greens", "Yellows"],
  es: ["Rojos", "Azules", "Verdes", "Amarillos"],
};

export const WIN = 3;
export const DRAW = 1;

/** Every pairing, in a fixed order: (0,1), (0,2), … */
export function matchesOf(n) {
  const out = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) out.push([i, j]);
  return out;
}

const pointsOf = (a, b) => (a > b ? WIN : a === b ? DRAW : 0);

/** The final table from results: [[goals of first team, goals of second], …] in matchesOf order. */
export function tableOf(n, results) {
  const rows = Array.from({ length: n }, (_, team) => ({ team, P: 0, W: 0, D: 0, L: 0, GF: 0, GA: 0, Pts: 0 }));
  matchesOf(n).forEach(([i, j], m) => {
    const [a, b] = results[m];
    for (const [t, f, g] of [[i, a, b], [j, b, a]]) {
      const r = rows[t];
      r.P++;
      r.GF += f;
      r.GA += g;
      r.Pts += pointsOf(f, g);
      if (f > g) r.W++;
      else if (f === g) r.D++;
      else r.L++;
    }
  });
  return rows;
}

/** The table in the usual order: points, then goal difference, then goals scored. */
export function sortedTable(rows) {
  return [...rows].sort((x, y) => y.Pts - x.Pts || y.GF - y.GA - (x.GF - x.GA) || y.GF - x.GF || x.team - y.team);
}

/**
 * Every set of results that fits what the table shows. `full` adds wins,
 * draws and losses to points and goals. Returns the distinct answers to the
 * asked matches (as "a:b,a:b") and how many result sets were found; it
 * stops early once two different answers are known, or after `limit` sets.
 * `given`: match index → a score the players are told outright.
 */
export function solveTable(n, rows, { full = false, asked = [], given = {}, limit = 200000 } = {}) {
  const matches = matchesOf(n);
  const want = Array.from({ length: n }, (_, t) => rows.find((r) => r.team === t));
  const gf = want.map((r) => r.GF);
  const ga = want.map((r) => r.GA);
  const pts = want.map((r) => r.Pts);
  const w = want.map((r) => r.W);
  const d = want.map((r) => r.D);
  const l = want.map((r) => r.L);
  // How many matches each team still has after match m.
  const left = matches.map((_, m) => {
    const c = new Array(n).fill(0);
    for (let k = m + 1; k < matches.length; k++) {
      c[matches[k][0]]++;
      c[matches[k][1]]++;
    }
    return c;
  });
  const score = [];
  const answers = new Set();
  let count = 0;
  let stopped = false;

  const done = (t) => gf[t] === 0 && ga[t] === 0 && (full ? w[t] === 0 && d[t] === 0 && l[t] === 0 : pts[t] === 0);
  const fits = (t, m) => {
    const rest = left[m][t];
    if (rest === 0) return done(t);
    // Points still to come can't be more than three a match, or negative.
    if (!full) return pts[t] >= 0 && pts[t] <= WIN * rest;
    return w[t] >= 0 && d[t] >= 0 && l[t] >= 0 && w[t] + d[t] + l[t] === rest;
  };
  const apply = (t, f, g, sign) => {
    gf[t] -= sign * f;
    ga[t] -= sign * g;
    pts[t] -= sign * pointsOf(f, g);
    if (f > g) w[t] -= sign;
    else if (f === g) d[t] -= sign;
    else l[t] -= sign;
  };

  function go(m) {
    if (stopped) return;
    if (m === matches.length) {
      count++;
      answers.add(asked.map((k) => score[k].join(":")).join(","));
      if (answers.size > 1 || count >= limit) stopped = true;
      return;
    }
    const [i, j] = matches[m];
    const known = given[m];
    for (let a = known ? known[0] : 0; a <= (known ? known[0] : Math.min(gf[i], ga[j])); a++) {
      for (let b = known ? known[1] : 0; b <= (known ? known[1] : Math.min(gf[j], ga[i])); b++) {
        apply(i, a, b, 1);
        apply(j, b, a, 1);
        if (fits(i, m) && fits(j, m)) {
          score[m] = [a, b];
          go(m + 1);
        }
        apply(i, a, b, -1);
        apply(j, b, a, -1);
        if (stopped) return;
      }
    }
  }
  go(0);
  return { answers: [...answers], count, complete: !stopped || answers.size > 1 };
}

/** The digits of a code, as match scores two at a time. */
export function codeScores(code) {
  const digits = String(code).replace(/\s+/g, "");
  const bad = [...digits].filter((c) => !/[0-9]/.test(c));
  const scores = [];
  for (let k = 0; k + 1 < digits.length; k += 2) scores.push([Number(digits[k]), Number(digits[k + 1])]);
  return { digits, bad, odd: digits.length % 2 === 1, scores };
}

/**
 * A tournament whose table gives the code. code: digits, two per asked
 * match. n: 3 or 4 teams. columns: "points" (points and goals), "full"
 * (wins, draws and losses as well) or "auto" (points if that's enough).
 */
export function planLeague({ code, n = 3, columns = "auto", seed = 1, tries = 400 } = {}) {
  const problems = [];
  const { bad, odd, scores } = codeScores(code);
  const matches = matchesOf(n);
  if (bad.length) problems.push({ level: "error", code: "fb-bad-digits", chars: bad.join(" ") });
  if (!scores.length && !bad.length) problems.push({ level: "error", code: "fb-no-code" });
  if (odd) problems.push({ level: "error", code: "fb-odd" });
  if (scores.length > matches.length) problems.push({ level: "error", code: "fb-too-long", max: matches.length * 2, n });
  if (problems.length) return { problems, n };

  const rng = mulberry32(seed * 104729 + n);
  const modes = columns === "auto" ? [false, true] : [columns === "full"];
  // Low scores in the other matches leave fewer ways to share the goals out.
  const LOW = [0, 0, 1, 1, 2, 3];
  const candidates = [];
  for (let k = 0; k < tries; k++) {
    const order = matches.map((_, m) => m);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const asked = order.slice(0, scores.length);
    const results = matches.map(() => [LOW[Math.floor(rng() * LOW.length)], LOW[Math.floor(rng() * LOW.length)]]);
    asked.forEach((m, q) => (results[m] = scores[q]));
    candidates.push({ asked, results, others: order.slice(scores.length) });
  }
  const unique = (c, full, given) => {
    const solved = solveTable(n, tableOf(n, c.results), { full, asked: c.asked, given });
    return solved.complete && solved.answers.length === 1 ? solved : null;
  };
  const done = (c, full, given, solved) => ({ problems, n, ...c, rows: tableOf(n, c.results), full, given, count: solved.count, matches });
  // Best: the table alone is enough.
  for (const full of modes) {
    for (const c of candidates) {
      const solved = unique(c, full, {});
      if (solved) return done(c, full, {}, solved);
    }
  }
  // Otherwise tell the players one or more of the other results, as few as will do.
  const full = modes[modes.length - 1];
  for (let reveal = 1; reveal <= matches.length - scores.length; reveal++) {
    for (const c of candidates.slice(0, 40)) {
      const given = {};
      c.others.slice(0, reveal).forEach((m) => (given[m] = c.results[m]));
      const solved = unique(c, full, given);
      if (solved) return done(c, full, given, solved);
    }
  }
  const c = candidates[0];
  problems.push({ level: "error", code: "fb-not-unique" });
  return { problems, n, ...c, rows: tableOf(n, c.results), full, given: {}, matches };
}
