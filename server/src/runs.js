// Runs of a game: live games an organiser starts and watches, and long-lived
// ones left up for anyone passing by. The phone game finds the game's current
// run by the game's id, so the game's QR code never changes.
//
// The phone (no sign-in; a team's own key proves it is that team):
//   GET  /play/:game                     → { run }   the run that's on, or null
//   POST /play/runs/:id/join { name }    → { team, key, name }
//   POST /play/runs/:id/teams/:team { key, events, name? }
//                                        → { run, opens, now }   reports progress; also the poll
//        events: [{ i, w: "o" | "s" | "h", at, h? }]  opened, solved, hints used
//   POST /play/runs/:id/report { team, key, i, text } → { ok }   a problem at a station
//   GET  /play/runs/:id/board            → { started, finished, fastest, today }
//
// The organisers (signed in, the event's owner or a co-organiser):
//   POST  /runs { event, game, kind, title, stations, codes, ends } → { run }
//   GET   /runs?event=…                  → { runs }
//   GET   /runs/:id                      → { run, teams, stations, reports }
//   PATCH /runs/:id { state?, open?, message?, ends?, handled? } → as GET
//   GET   /runs/:id/activity?tz=…      → { funnel, days, lastSeen, total }   (also for admins)
//        funnel: { opened, reached: [per station], solved: [per station], finished }
//        days: [{ day: "YYYY-MM-DD", started, finished }] the last 60 days, in the asker's time zone
//
// The server's clock is the one that counts: a reported time is kept only
// between the team's joining and now (a phone that was offline reports late,
// with the time it happened).

import { eventRole } from "./access.js";
import { Fail } from "./publish.js";

const KINDS = ["live", "open"];
const STATES = ["on", "paused", "over"];
const MAX_TEAMS_SHOWN = 300;
const MAX_REPORTS_PER_TEAM = 10;

const enc = new TextEncoder();
async function sha256(text) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text)));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function randomId(bytes = 12) {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
const clean = (s, max) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const json = (s, fallback) => {
  try {
    return JSON.parse(s);
  } catch {
    return fallback;
  }
};

/** A run's row, closed if its time is up. */
async function runRow(env, id, now) {
  const row = await env.DB.prepare("SELECT * FROM runs WHERE id = ?").bind(id).first();
  if (!row) return null;
  if (row.state !== "over" && row.ends && row.ends <= now) {
    await env.DB.prepare("UPDATE runs SET state = 'over', ended = ? WHERE id = ?").bind(row.ends, id).run();
    return { ...row, state: "over", ended: row.ends };
  }
  return row;
}

/** What a phone may know of a run. */
const forPhone = (r) => ({
  id: r.id,
  kind: r.kind,
  title: r.title,
  state: r.state,
  n: r.stations,
  ends: r.ends || null,
  msg: r.message ? { text: r.message, at: r.message_at } : null,
});

/** Release codes of the stations the organisers opened (only those). */
function opensOf(r) {
  const codes = json(r.codes, {});
  const out = {};
  for (const i of json(r.opened, [])) if (codes[i]) out[i] = codes[i];
  return out;
}

async function teamFor(env, run, teamId, key) {
  const team = await env.DB.prepare("SELECT * FROM run_teams WHERE id = ? AND run_id = ?").bind(teamId, run.id).first();
  if (!team || team.key_hash !== (await sha256(String(key || "")))) throw new Fail(403, "not-your-team");
  return team;
}

/** Merge reported events into a team's progress: the earliest time of each, kept in [joined, now]. */
export function mergeProgress(progress, events, { joined, now, stations }) {
  const p = { ...progress };
  for (const e of Array.isArray(events) ? events.slice(0, 200) : []) {
    const i = parseInt(e?.i, 10);
    if (!(i >= 0 && i < stations)) continue;
    const st = (p[i] = { ...(p[i] || {}) });
    if (e.w === "h") {
      st.h = Math.max(st.h || 0, Math.min(20, parseInt(e.h, 10) || 0));
      continue;
    }
    if (e.w !== "o" && e.w !== "s") continue;
    const at = Math.min(now, Math.max(joined, Number(e.at) || now));
    if (!st[e.w] || at < st[e.w]) st[e.w] = at;
    // Solved means it was open too.
    if (e.w === "s" && (!st.o || st.o > at)) st.o = at;
  }
  const solved = Object.values(p).filter((x) => x.s).length;
  const done = solved >= stations ? Math.max(...Object.values(p).map((x) => x.s || 0)) : null;
  return { progress: p, done };
}

async function board(env, run, now) {
  const counts = await env.DB.prepare("SELECT COUNT(*) AS started, COUNT(done) AS finished FROM run_teams WHERE run_id = ?").bind(run.id).first();
  const fastest = async (since) =>
    (
      await env.DB.prepare(
        "SELECT name, done - joined AS ms FROM run_teams WHERE run_id = ? AND done IS NOT NULL AND done >= ? ORDER BY ms ASC LIMIT 10",
      )
        .bind(run.id, since)
        .all()
    ).results;
  return { started: counts.started, finished: counts.finished, fastest: await fastest(0), today: await fastest(now - 86400_000) };
}

/** The phone's requests (no sign-in). Returns a body, or null when the path isn't one of these. */
export async function players(req, env, path, now, readJson) {
  let m = /^\/play\/([\w-]{1,64})$/.exec(path);
  if (m && req.method === "GET") {
    const row = await env.DB.prepare("SELECT id FROM runs WHERE game_id = ? AND state != 'over' ORDER BY created DESC LIMIT 1").bind(m[1]).first();
    const run = row && (await runRow(env, row.id, now));
    return { run: run && run.state !== "over" ? forPhone(run) : null };
  }
  m = /^\/play\/runs\/([\w-]{1,32})(?:\/(join|report|board|teams\/([\w-]{1,32})))?$/.exec(path);
  if (!m || !m[2]) return null;
  const run = await runRow(env, m[1], now);
  if (!run) throw new Fail(404, "no-run");

  if (m[2] === "board" && req.method === "GET") return board(env, run, now);

  if (m[2] === "join" && req.method === "POST") {
    if (run.state === "over") throw new Fail(409, "over");
    const body = await readJson(req, 4096);
    let name = clean(body.name, 40);
    const { n } = await env.DB.prepare("SELECT COUNT(*) AS n FROM run_teams WHERE run_id = ?").bind(run.id).first();
    if (!name) {
      if (run.kind === "live") throw new Fail(400, "name");
      name = `#${n + 1}`;
    } else if (run.kind === "live") {
      // Two teams by one name: the second gets a number.
      const same = await env.DB.prepare("SELECT COUNT(*) AS n FROM run_teams WHERE run_id = ? AND (name = ? OR name LIKE ?)").bind(run.id, name, `${name} (%)`).first();
      if (same.n) name = `${name} (${same.n + 1})`;
    }
    const team = randomId(9);
    const key = randomId(18);
    await env.DB.prepare("INSERT INTO run_teams (id, run_id, name, key_hash, joined, seen) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(team, run.id, name, await sha256(key), now, now)
      .run();
    return { team, key, name, run: forPhone(run) };
  }

  if (m[2] === "report" && req.method === "POST") {
    const body = await readJson(req, 4096);
    const team = await teamFor(env, run, body.team, body.key);
    const i = parseInt(body.i, 10);
    const text = clean(body.text, 500);
    if (!(i >= 0 && i < run.stations) || !text) throw new Fail(400, "bad-report");
    const { n } = await env.DB.prepare("SELECT COUNT(*) AS n FROM run_reports WHERE team_id = ?").bind(team.id).first();
    if (n >= MAX_REPORTS_PER_TEAM) throw new Fail(429, "too-many");
    await env.DB.prepare("INSERT INTO run_reports (run_id, team_id, station, text, created) VALUES (?, ?, ?, ?, ?)").bind(run.id, team.id, i, text, now).run();
    return { ok: true };
  }

  if (m[3] && req.method === "POST") {
    const body = await readJson(req, 32 * 1024);
    const team = await teamFor(env, run, m[3], body.key);
    if (run.state !== "over") {
      const { progress, done } = mergeProgress(json(team.progress, {}), body.events, { joined: team.joined, now, stations: run.stations });
      const name = run.kind === "open" && body.name ? clean(body.name, 40) : team.name;
      await env.DB.prepare("UPDATE run_teams SET progress = ?, done = ?, seen = ?, name = ? WHERE id = ?")
        .bind(JSON.stringify(progress), done, now, name || team.name, team.id)
        .run();
    }
    return { run: forPhone(run), opens: run.state === "over" ? {} : opensOf(run), now };
  }
  return null;
}

/** What the organisers see of a run. */
async function full(env, run) {
  const { results } = await env.DB.prepare(
    `SELECT id, name, joined, seen, progress, done FROM run_teams WHERE run_id = ? ORDER BY joined DESC LIMIT ${MAX_TEAMS_SHOWN}`,
  )
    .bind(run.id)
    .all();
  const teams = results.map((t) => ({ ...t, progress: json(t.progress, {}) }));
  // Each station: how many opened and solved it, and when it was last solved
  // (a long-lived game's station nobody solves lately may be broken).
  const stations = Array.from({ length: run.stations }, (_, i) => {
    const solved = teams.map((t) => t.progress[i]?.s).filter(Boolean);
    return { opened: teams.filter((t) => t.progress[i]?.o).length, solved: solved.length, last: solved.length ? Math.max(...solved) : null };
  });
  const reports = (
    await env.DB.prepare("SELECT r.id, r.station, r.text, r.created, r.handled, t.name AS team FROM run_reports r LEFT JOIN run_teams t ON t.id = r.team_id WHERE r.run_id = ? ORDER BY r.created DESC LIMIT 100")
      .bind(run.id)
      .all()
  ).results;
  const { codes, opened, started_by, ...rest } = run;
  return { run: { ...rest, opened: json(opened, []), codes: Object.keys(json(codes, {})).map(Number) }, teams, stations, reports };
}

async function mayRun(env, user, eventId, { admins = false } = {}) {
  if (admins && user.role === "admin") return;
  if (!(await eventRole(env, user.id, eventId))) throw new Fail(403, "not-yours");
}

const DAY = 86400_000;
const ACTIVITY_DAYS = 60;

/**
 * How far people got in a run, and when they came: from every team, not
 * only the ones the organisers' page lists. tz: the asker's offset from UTC
 * in minutes (as Date's getTimezoneOffset, negated), for their days.
 */
export async function activity(env, run, now, tz = 0) {
  const { results } = await env.DB.prepare("SELECT joined, seen, progress, done FROM run_teams WHERE run_id = ?").bind(run.id).all();
  const reached = Array(run.stations).fill(0);
  const solved = Array(run.stations).fill(0);
  const shift = Math.max(-14 * 60, Math.min(14 * 60, Number(tz) || 0)) * 60_000;
  const dayOf = (ms) => new Date(ms + shift).toISOString().slice(0, 10);
  const days = new Map();
  for (let k = ACTIVITY_DAYS - 1; k >= 0; k--) days.set(dayOf(now - k * DAY), { started: 0, finished: 0 });
  let lastSeen = null;
  for (const t of results) {
    const p = json(t.progress, {});
    for (let i = 0; i < run.stations; i++) {
      if (p[i]?.o || p[i]?.s) reached[i]++;
      if (p[i]?.s) solved[i]++;
    }
    const d = days.get(dayOf(t.joined));
    if (d) d.started++;
    if (t.done) {
      const f = days.get(dayOf(t.done));
      if (f) f.finished++;
    }
    lastSeen = Math.max(lastSeen || 0, t.seen || t.joined) || null;
  }
  return {
    total: results.length,
    funnel: { opened: results.length, reached, solved, finished: results.filter((t) => t.done).length },
    days: [...days].map(([day, v]) => ({ day, ...v })),
    lastSeen,
  };
}

/** The organisers' requests (signed in). Returns a body, or null when the path isn't one of these. */
export async function runs(req, env, user, path, now, readJson) {
  if (path === "/runs" && req.method === "POST") {
    const b = await readJson(req, 16 * 1024);
    const event = clean(b.event, 64);
    const game = clean(b.game, 64);
    const stations = parseInt(b.stations, 10);
    if (!event || !/^[\w-]+$/.test(game) || !(stations > 0 && stations <= 60) || !KINDS.includes(b.kind)) throw new Fail(400, "bad-run");
    await mayRun(env, user, event);
    const ends = b.ends ? Number(b.ends) : null;
    if (ends && ends <= now) throw new Fail(400, "ends-past");
    const codes = {};
    for (const [i, code] of Object.entries(b.codes || {})) if (+i >= 0 && +i < stations && /^\d{3,8}$/.test(String(code))) codes[+i] = String(code);
    // One run of a game at a time: a new one ends the one before.
    await env.DB.prepare("UPDATE runs SET state = 'over', ended = ? WHERE game_id = ? AND state != 'over'").bind(now, game).run();
    const id = randomId(9);
    await env.DB.prepare(
      "INSERT INTO runs (id, game_id, event_id, started_by, kind, title, stations, state, created, ends, codes) VALUES (?, ?, ?, ?, ?, ?, ?, 'on', ?, ?, ?)",
    )
      .bind(id, game, event, user.id, b.kind, clean(b.title, 80), stations, now, ends, JSON.stringify(codes))
      .run();
    return full(env, await runRow(env, id, now));
  }
  if (path === "/runs" && req.method === "GET") {
    const event = clean(new URL(req.url).searchParams.get("event"), 64);
    await mayRun(env, user, event);
    const { results } = await env.DB.prepare(
      `SELECT r.id, r.game_id, r.kind, r.title, r.state, r.created, r.ends, r.ended, r.stations,
              (SELECT COUNT(*) FROM run_teams t WHERE t.run_id = r.id) AS teams,
              (SELECT COUNT(done) FROM run_teams t WHERE t.run_id = r.id) AS finished
       FROM runs r WHERE r.event_id = ? ORDER BY r.created DESC LIMIT 50`,
    )
      .bind(event)
      .all();
    // A long-lived run whose end date passed shows as over.
    return { runs: results.map((r) => (r.state !== "over" && r.ends && r.ends <= now ? { ...r, state: "over" } : r)) };
  }
  const a = /^\/runs\/([\w-]{1,32})\/activity$/.exec(path);
  if (a && req.method === "GET") {
    const run = await runRow(env, a[1], now);
    if (!run) throw new Fail(404, "no-run");
    await mayRun(env, user, run.event_id, { admins: true });
    return activity(env, run, now, new URL(req.url).searchParams.get("tz"));
  }
  const m = /^\/runs\/([\w-]{1,32})$/.exec(path);
  if (!m) return null;
  const run = await runRow(env, m[1], now);
  if (!run) throw new Fail(404, "no-run");
  // Admins may look (not act): a long-lived game anyone can play.
  await mayRun(env, user, run.event_id, { admins: req.method === "GET" });
  if (req.method === "GET") return full(env, run);
  if (req.method === "PATCH") {
    const b = await readJson(req, 8 * 1024);
    if (run.state === "over" && b.state !== undefined) throw new Fail(409, "over");
    const set = [];
    const args = [];
    if (b.state !== undefined) {
      if (!STATES.includes(b.state)) throw new Fail(400, "bad-state");
      set.push("state = ?", "ended = ?");
      args.push(b.state, b.state === "over" ? now : null);
    }
    if (b.open !== undefined) {
      const i = parseInt(b.open, 10);
      if (!(i >= 0 && i < run.stations) || !json(run.codes, {})[i]) throw new Fail(400, "no-code");
      set.push("opened = ?");
      args.push(JSON.stringify([...new Set([...json(run.opened, []), i])]));
    }
    if (b.message !== undefined) {
      set.push("message = ?", "message_at = ?");
      args.push(clean(b.message, 280), now);
    }
    if (b.ends !== undefined) {
      const ends = b.ends ? Number(b.ends) : null;
      if (ends && ends <= now) throw new Fail(400, "ends-past");
      set.push("ends = ?");
      args.push(ends);
    }
    if (set.length) await env.DB.prepare(`UPDATE runs SET ${set.join(", ")} WHERE id = ?`).bind(...args, run.id).run();
    if (b.handled !== undefined) await env.DB.prepare("UPDATE run_reports SET handled = 1 WHERE id = ? AND run_id = ?").bind(parseInt(b.handled, 10), run.id).run();
    return full(env, await runRow(env, run.id, now));
  }
  return null;
}
