// Co-organisers, and the news a person sees in the studio.
//
//   GET    /events/:id/organisers           → { owner, organisers: [{ email, name, picture, state }] }
//   POST   /events/:id/organisers  { email } → { organisers }     owner only: invite
//   DELETE /events/:id/organisers/:email    → { organisers }     owner: remove anyone; organiser: leave
//   GET    /invites                         → { invites: [{ event, name, from, created }] }   waiting for me
//   POST   /invites/:event/accept           → { ok }
//   POST   /invites/:event/decline          → { ok }
//   POST   /news/seen                       → { ok }   the decisions so far were seen
//
// An invite is for an email address: whoever signs in with that (Google
// checked) address sees it and may accept it.

import { eventRole } from "./access.js";
import { Fail } from "./publish.js";

const MAX_ORGANISERS = 20;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const norm = (email) => String(email || "").trim().toLowerCase();

async function listOrganisers(env, eventId) {
  const owner = await env.DB.prepare("SELECT u.id, u.name, u.email, u.picture FROM events e JOIN users u ON u.id = e.owner_id WHERE e.id = ?").bind(eventId).first();
  const { results } = await env.DB.prepare(
    `SELECT o.email, o.created, o.accepted, u.name, u.picture FROM event_organisers o LEFT JOIN users u ON u.id = o.user_id
     WHERE o.event_id = ? ORDER BY o.created`,
  )
    .bind(eventId)
    .all();
  return {
    owner: owner && { name: owner.name || "", email: owner.email || "", picture: owner.picture || "" },
    organisers: results.map((o) => ({ email: o.email, name: o.name || "", picture: o.picture || "", state: o.accepted ? "joined" : "invited", created: o.created })),
  };
}

/** Pending invites, decisions on my games I haven't seen, and (admins) games waiting. */
export async function news(env, user) {
  const invites = await env.DB.prepare("SELECT COUNT(*) AS n FROM event_organisers WHERE email = ? AND user_id IS NULL").bind(norm(user.email)).first();
  const decided = await env.DB.prepare("SELECT COUNT(*) AS n FROM publish_requests WHERE user_id = ? AND state IN ('approved', 'rejected') AND decided > ?")
    .bind(user.id, user.news_seen || 0)
    .first();
  const out = { invites: invites?.n ?? 0, decided: decided?.n ?? 0 };
  if (user.role === "admin") out.waiting = (await env.DB.prepare("SELECT COUNT(*) AS n FROM publish_requests WHERE state = 'waiting'").first())?.n ?? 0;
  return out;
}

/** Answer an organisers, invites or news request, or null if the path isn't one. */
export async function organisers(req, env, user, path, now, readJson) {
  const m = /^\/events\/([\w-]{1,64})\/organisers(?:\/([^/]+))?$/.exec(path);
  if (m) {
    const eventId = m[1];
    const role = await eventRole(env, user.id, eventId);
    if (!role) {
      const exists = await env.DB.prepare("SELECT 1 AS ok FROM events WHERE id = ?").bind(eventId).first();
      throw exists ? new Fail(403, "not-yours") : new Fail(404, "no-event");
    }
    if (!m[2] && req.method === "GET") return listOrganisers(env, eventId);
    if (!m[2] && req.method === "POST") {
      if (role !== "owner") throw new Fail(403, "owner-only");
      const email = norm((await readJson(req)).email);
      if (!EMAIL.test(email)) throw new Fail(400, "bad-email");
      if (email === norm(user.email)) throw new Fail(400, "not-yourself");
      const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM event_organisers WHERE event_id = ?").bind(eventId).first();
      if ((n?.n ?? 0) >= MAX_ORGANISERS) throw new Fail(429, "too-many-organisers");
      await env.DB.prepare("INSERT OR IGNORE INTO event_organisers (event_id, email, invited_by, created) VALUES (?, ?, ?, ?)").bind(eventId, email, user.id, now).run();
      return listOrganisers(env, eventId);
    }
    if (m[2] && req.method === "DELETE") {
      const email = norm(decodeURIComponent(m[2]));
      if (role !== "owner" && email !== norm(user.email)) throw new Fail(403, "owner-only");
      await env.DB.prepare("DELETE FROM event_organisers WHERE event_id = ? AND email = ?").bind(eventId, email).run();
      return listOrganisers(env, eventId);
    }
    throw new Fail(404, "no-such-path");
  }

  if (path === "/invites" && req.method === "GET") {
    const { results } = await env.DB.prepare(
      `SELECT o.event_id, o.created, e.name, u.name AS from_name, u.email AS from_email FROM event_organisers o
       JOIN events e ON e.id = o.event_id JOIN users u ON u.id = o.invited_by
       WHERE o.email = ? AND o.user_id IS NULL ORDER BY o.created DESC`,
    )
      .bind(norm(user.email))
      .all();
    return { invites: results.map((r) => ({ event: r.event_id, name: r.name, from: { name: r.from_name || "", email: r.from_email || "" }, created: r.created })) };
  }
  const i = /^\/invites\/([\w-]{1,64})\/(accept|decline)$/.exec(path);
  if (i && req.method === "POST") {
    const email = norm(user.email);
    const invite = email && (await env.DB.prepare("SELECT * FROM event_organisers WHERE event_id = ? AND email = ?").bind(i[1], email).first());
    if (!invite) throw new Fail(404, "no-invite");
    if (i[2] === "decline") await env.DB.prepare("DELETE FROM event_organisers WHERE event_id = ? AND email = ?").bind(i[1], email).run();
    else await env.DB.prepare("UPDATE event_organisers SET user_id = ?, accepted = COALESCE(accepted, ?) WHERE event_id = ? AND email = ?").bind(user.id, now, i[1], email).run();
    return { ok: true };
  }

  if (path === "/news/seen" && req.method === "POST") {
    await env.DB.prepare("UPDATE users SET news_seen = ? WHERE id = ?").bind(now, user.id).run();
    return { ok: true };
  }
  return null;
}
