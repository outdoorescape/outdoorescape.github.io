// What admins see and do: who has an account and what each may do, and the
// games waiting for approval. Only for users whose role is "admin".
//
//   GET   /admin/users                → { users: [{ id, name, email, picture, role, canPublish, blocked, created, seen, events, games, waiting }] }
//   PATCH /admin/users/:id  { canPublish?, blocked?, admin? } → { user }
//   GET   /admin/requests?state=waiting|done → { requests: [...] }   (with who sent each)
//   GET   /admin/requests/:id         → { request, files }   files: to look at before deciding
//   POST  /admin/requests/:id/approve → { changed }           publishes it, for its sender
//   POST  /admin/requests/:id/reject  { note } → { ok }
//   GET   /admin/runs                 → { runs: [...] }   the games left up for anyone, newest first

import { addressForRequest, closeRequest, Fail, github, requestKey, writeGame } from "./publish.js";

const row = (u) => ({
  id: u.id,
  name: u.name || "",
  email: u.email || "",
  picture: u.picture || "",
  role: u.role,
  canPublish: !!u.can_publish,
  blocked: !!u.blocked,
  created: u.created,
  seen: u.seen || null,
  events: u.events ?? 0,
  games: u.games ?? 0,
  waiting: u.waiting ?? 0,
});

const USERS = `SELECT u.*,
  (SELECT COUNT(*) FROM events e WHERE e.owner_id = u.id) AS events,
  (SELECT COUNT(*) FROM games g WHERE g.owner_id = u.id) AS games,
  (SELECT COUNT(*) FROM publish_requests r WHERE r.user_id = u.id AND r.state = 'waiting') AS waiting
  FROM users u`;

const request = (r) => ({
  id: r.id,
  slug: r.slug,
  event: r.event_id,
  replaces: r.replaces || null,
  title: r.title,
  entry: JSON.parse(r.entry || "{}"),
  size: r.size,
  state: r.state,
  note: r.note || "",
  created: r.created,
  decided: r.decided || null,
  user: { id: r.user_id, name: r.user_name || "", email: r.user_email || "", picture: r.user_picture || "" },
  decidedBy: r.decider_name || null,
});
const REQUESTS = `SELECT r.*, u.name AS user_name, u.email AS user_email, u.picture AS user_picture, d.name AS decider_name
  FROM publish_requests r JOIN users u ON u.id = r.user_id LEFT JOIN users d ON d.id = r.decided_by`;

async function waitingRequest(env, id) {
  const r = await env.DB.prepare(`${REQUESTS} WHERE r.id = ?`).bind(id).first();
  if (!r) throw new Fail(404, "no-request");
  if (r.state !== "waiting") throw new Fail(409, "decided", { state: r.state });
  return r;
}

/** Answer an /admin request, or null if the path isn't one. */
export async function admin(req, env, me, path, now, deps, readJson) {
  if (!path.startsWith("/admin/")) return null;
  if (me.role !== "admin") throw new Fail(403, "not-admin");
  const url = new URL(req.url);

  if (path === "/admin/users" && req.method === "GET") {
    const { results } = await env.DB.prepare(`${USERS} ORDER BY u.seen DESC, u.created DESC`).all();
    return { users: results.map(row) };
  }
  const u = /^\/admin\/users\/([\w-]{1,32})$/.exec(path);
  if (u && req.method === "PATCH") {
    const body = await readJson(req);
    const target = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(u[1]).first();
    if (!target) throw new Fail(404, "no-user");
    // An admin can't lock themselves out by mistake.
    if (target.id === me.id && (body.blocked === true || body.admin === false)) throw new Fail(400, "not-yourself");
    const changes = [
      ["can_publish", body.canPublish, body.canPublish ? 1 : 0],
      ["blocked", body.blocked, body.blocked ? 1 : 0],
      ["role", body.admin, body.admin ? "admin" : "member"],
    ].filter(([, given]) => typeof given === "boolean");
    const set = changes.map(([column]) => `${column} = ?`);
    const args = changes.map(([, , value]) => value);
    if (!set.length) throw new Fail(400, "nothing-to-change");
    await env.DB.prepare(`UPDATE users SET ${set.join(", ")} WHERE id = ?`).bind(...args, target.id).run();
    // A blocked user is signed out everywhere.
    if (body.blocked === true) await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(target.id).run();
    return { user: row(await env.DB.prepare(`${USERS} WHERE u.id = ?`).bind(target.id).first()) };
  }

  if (path === "/admin/runs" && req.method === "GET") {
    const { results } = await env.DB.prepare(
      `SELECT r.id, r.event_id, r.title, r.state, r.created, r.ends, r.ended, r.stations,
              e.name AS event_name, u.name AS owner_name, u.email AS owner_email,
              (SELECT COUNT(*) FROM run_teams t WHERE t.run_id = r.id) AS teams,
              (SELECT COUNT(done) FROM run_teams t WHERE t.run_id = r.id) AS finished,
              (SELECT MAX(seen) FROM run_teams t WHERE t.run_id = r.id) AS last_seen
       FROM runs r LEFT JOIN events e ON e.id = r.event_id LEFT JOIN users u ON u.id = e.owner_id
       WHERE r.kind = 'open' ORDER BY r.created DESC LIMIT 200`,
    ).all();
    // One whose end date passed shows as over.
    return { runs: results.map((x) => (x.state !== "over" && x.ends && x.ends <= now ? { ...x, state: "over" } : x)) };
  }
  if (path === "/admin/requests" && req.method === "GET") {
    const done = url.searchParams.get("state") === "done";
    const sql = done
      ? `${REQUESTS} WHERE r.state IN ('approved', 'rejected') ORDER BY r.decided DESC LIMIT 100`
      : `${REQUESTS} WHERE r.state = 'waiting' ORDER BY r.created ASC`;
    const { results } = await env.DB.prepare(sql).all();
    return { requests: results.map(request) };
  }
  const r = /^\/admin\/requests\/([\w-]{1,32})(\/approve|\/reject)?$/.exec(path);
  if (r && !r[2] && req.method === "GET") {
    const found = await env.DB.prepare(`${REQUESTS} WHERE r.id = ?`).bind(r[1]).first();
    if (!found) throw new Fail(404, "no-request");
    const file = found.state === "waiting" ? await env.FILES.get(requestKey(found.id)) : null;
    return { request: request(found), files: file ? JSON.parse(await file.text()).files : [] };
  }
  if (r && r[2] === "/approve" && req.method === "POST") {
    const found = await waitingRequest(env, r[1]);
    const file = await env.FILES.get(requestKey(found.id));
    if (!file) throw new Fail(410, "files-gone");
    const { files, remove } = JSON.parse(await file.text());
    const gh = github(env, deps);
    await addressForRequest(env, gh, found, now);
    const changed = await writeGame(env, gh, {
      ownerId: found.user_id,
      slug: found.slug,
      eventId: found.event_id,
      files,
      entry: JSON.parse(found.entry),
      remove,
      replaces: found.replaces,
      now,
    });
    await closeRequest(env, found.id, "approved", now, { by: me.id });
    return { changed };
  }
  if (r && r[2] === "/reject" && req.method === "POST") {
    const { note = "" } = await readJson(req);
    const found = await waitingRequest(env, r[1]);
    await closeRequest(env, found.id, "rejected", now, { by: me.id, note: String(note).slice(0, 1000) });
    return { ok: true };
  }
  throw new Fail(404, "no-such-path");
}
