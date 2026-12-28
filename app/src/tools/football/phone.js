// The league table as a phone card: the table itself (it scrolls sideways
// when wide), the scores already known, and the matches to work out, each
// with boxes for its goals. See play/PhoneCard.vue for the blocks.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { planLeague, sortedTable, TEAM_NAMES } from "./football.js";

export function footballCard(s, lang) {
  const l = lang === "en" || lang === "es" ? lang : "he";
  const T = (key, params) => tIn(l, key, params);
  const n = Number(s.teams) === 4 ? 4 : 3;
  const plan = planLeague({ code: s.message ?? "", n, columns: s.columns || "auto", seed: Math.max(1, parseInt(s.seed, 10) || 1) });
  if (plan.problems.some((p) => p.level === "error")) return null;
  const nameOf = (team) => String(s.names?.[team] || "").trim() || TEAM_NAMES[l][team];
  const sides = (m) => plan.matches[m].map(nameOf);
  const head = [T("fb.sheet.team"), T("fb.sheet.played")];
  if (plan.full) head.push(T("fb.sheet.won"), T("fb.sheet.drawn"), T("fb.sheet.lost"));
  head.push(T("fb.sheet.for"), T("fb.sheet.against"), T("fb.sheet.points"));
  const rows = sortedTable(plan.rows).map((r) => [nameOf(r.team), r.P, ...(plan.full ? [r.W, r.D, r.L] : []), r.GF, r.GA, r.Pts].map(String));
  const blocks = [{ h: T("fb.sheet.title") }, { p: T("fb.sheet.rules", { n }) }, { t: { h: head, r: rows } }];
  const given = Object.entries(plan.given || {});
  if (given.length) {
    blocks.push({ p: T("fb.sheet.known"), b: 1 });
    for (const [m, score] of given) {
      const [a, b] = sides(Number(m));
      blocks.push({ p: `${a} ${score[0]} – ${b} ${score[1]}` });
    }
  }
  blocks.push({ p: T("fb.sheet.ask"), b: 1 });
  // Each match: its two teams, with a box for each one's goals.
  blocks.push({
    m: plan.asked.map((m, i) => {
      const [a, b] = sides(m);
      return { n: i + 1, a, b };
    }),
  });
  blocks.push({ p: T("fb.sheet.code") });
  return { d: l === "he" ? "rtl" : "ltr", b: blocks };
}
