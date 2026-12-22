// The server's requests. Everything answers JSON; errors are { error: code }.
//
//   POST   /auth/google   { credential }  → { token, user }   sign in
//   POST   /auth/signout                  → { ok }
//   GET    /me                            → { user }
//   GET    /events                        → { events: [{ id, name, version, updated, size }] }
//   GET    /events/:id                    → { version, event }
//   PUT    /events/:id    { event, version } → { version }    version: the one this
//                                          change was made on (0 for a new event);
//                                          409 { error: "changed", version } if it moved on
//   DELETE /events/:id?version=n          → { ok }
//   /games…                               publishing: see publish.js
//   /admin/…                              admins: people and requests, see admin.js
//
// A signed-in browser sends "Authorization: Bearer <token>".

import { verifyGoogle } from "./google.js";
import { Answer, Fail, games, mayPublish } from "./publish.js";
import { admin, waitingCount } from "./admin.js";

const SESSION_DAYS = 60;
const MAX_EVENT = 25 * 1024 * 1024; // an event with its pictures

const enc = new TextEncoder();
async function sha256(text) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text)));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function randomId(bytes = 16) {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function cors(req, env) {
  const origin = req.headers.get("Origin") || "";
  const allowed = String(env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!allowed.includes(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}
const reply = (req, env, body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...cors(req, env) } });

const publicUser = (u, env) => ({ id: u.id, name: u.name || "", email: u.email || "", picture: u.picture || "", role: u.role, canPublish: mayPublish(u, env) });

async function readJson(req, max = 64 * 1024) {
  const text = await req.text();
  if (text.length > max) throw new Fail(413, "too-big");
  try {
    return JSON.parse(text);
  } catch {
    throw new Fail(400, "bad-json");
  }
}

/** The signed-in user, or a 401. */
async function who(req, env, now) {
  const m = /^Bearer (\S+)$/.exec(req.headers.get("Authorization") || "");
  if (!m) throw new Fail(401, "signed-out");
  const row = await env.DB.prepare(
    "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.hash = ? AND s.expires > ?",
  )
    .bind(await sha256(m[1]), now)
    .first();
  if (!row) throw new Fail(401, "signed-out");
  if (row.blocked) throw new Fail(403, "blocked");
  return row;
}

// An event as the studio exports it: checked enough to be one.
function checkEvent(event, id) {
  const ok =
    event &&
    event.id === id &&
    typeof event.name === "string" &&
    Array.isArray(event.stations) &&
    event.stations.every((st) => st && typeof st.id === "string" && typeof st.type === "string");
  if (!ok) throw new Fail(400, "not-an-event");
}

async function signIn(req, env, now, deps) {
  const { credential } = await readJson(req);
  let claims;
  try {
    claims = await verifyGoogle(credential, env.GOOGLE_CLIENT_ID, { ...deps.google, now });
  } catch {
    throw new Fail(401, "bad-sign-in");
  }
  let user = await env.DB.prepare("SELECT * FROM users WHERE google_sub = ?").bind(claims.sub).first();
  if (!user) {
    user = { id: randomId(9), role: "member", blocked: 0 };
    await env.DB.prepare("INSERT INTO users (id, google_sub, email, name, picture, created, seen) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(user.id, claims.sub, claims.email || "", claims.name || "", claims.picture || "", now, now)
      .run();
  } else {
    await env.DB.prepare("UPDATE users SET email = ?, name = ?, picture = ?, seen = ? WHERE id = ?")
      .bind(claims.email || "", claims.name || "", claims.picture || "", now, user.id)
      .run();
  }
  user = { ...user, email: claims.email || "", name: claims.name || "", picture: claims.picture || "" };
  if (user.blocked) throw new Fail(403, "blocked");
  const token = randomId(32);
  await env.DB.prepare("INSERT INTO sessions (hash, user_id, created, expires) VALUES (?, ?, ?, ?)")
    .bind(await sha256(token), user.id, now, now + SESSION_DAYS * 86400_000)
    .run();
  return { token, user: publicUser(user, env) };
}

// Each version of an event is a file of its own; the table says which is
// current. A save that loses a race leaves the winner's file alone, and the
// last few versions stay as a history.
const eventKey = (id, version) => `events/${id}/${version}.json`;
const KEEP_VERSIONS = 5;

async function ownEvent(env, user, id) {
  const row = await env.DB.prepare("SELECT * FROM events WHERE id = ?").bind(id).first();
  if (!row) return null;
  if (row.owner_id !== user.id) throw new Fail(403, "not-yours");
  return row;
}

async function putEvent(req, env, user, id, now) {
  const length = Number(req.headers.get("Content-Length") || 0);
  if (length > MAX_EVENT) throw new Fail(413, "too-big");
  const { event, version = 0 } = await readJson(req, MAX_EVENT);
  checkEvent(event, id);
  const row = await ownEvent(env, user, id);
  const current = row ? row.version : 0;
  if (version !== current) throw new Fail(409, "changed", { version: current });
  const text = JSON.stringify(event);
  const next = current + 1;
  await env.FILES.put(eventKey(id, next), text);
  // Only if nobody else moved it on meanwhile; otherwise theirs stays and we say so.
  const res = row
    ? await env.DB.prepare("UPDATE events SET name = ?, version = ?, size = ?, updated = ? WHERE id = ? AND version = ?")
        .bind(event.name, next, text.length, now, id, current)
        .run()
    : await env.DB.prepare("INSERT OR IGNORE INTO events (id, owner_id, name, version, size, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .bind(id, user.id, event.name, next, text.length, now, now)
        .run();
  if (!res.meta?.changes) {
    const now2 = await env.DB.prepare("SELECT version, owner_id FROM events WHERE id = ?").bind(id).first();
    if (now2 && now2.owner_id !== user.id) throw new Fail(403, "not-yours");
    throw new Fail(409, "changed", { version: now2?.version ?? 0 });
  }
  if (next > KEEP_VERSIONS) await env.FILES.delete(eventKey(id, next - KEEP_VERSIONS));
  return { version: next };
}

/** Answer one request. deps: for tests ({ now, google: { getKeys }, github: { fetch } }). */
export async function handle(req, env, deps = {}) {
  const now = deps.now ?? Date.now();
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req, env) });
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  try {
    if (path === "/auth/google" && req.method === "POST") return reply(req, env, await signIn(req, env, now, deps));
    if (path === "/") return reply(req, env, { ok: true, service: "outdoorescape" });

    const user = await who(req, env, now);
    if (path === "/auth/signout" && req.method === "POST") {
      const token = /^Bearer (\S+)$/.exec(req.headers.get("Authorization"))[1];
      await env.DB.prepare("DELETE FROM sessions WHERE hash = ?").bind(await sha256(token)).run();
      return reply(req, env, { ok: true });
    }
    if (path === "/me" && req.method === "GET") {
      // An admin also hears how many games wait for approval.
      const me = publicUser(user, env);
      if (user.role === "admin") me.waiting = await waitingCount(env);
      return reply(req, env, { user: me });
    }
    if (path === "/events" && req.method === "GET") {
      const { results } = await env.DB.prepare("SELECT id, name, version, updated, size FROM events WHERE owner_id = ? ORDER BY updated DESC")
        .bind(user.id)
        .all();
      return reply(req, env, { events: results });
    }
    if (path === "/games" || path.startsWith("/games/") || path.startsWith("/admin/")) {
      const out = path.startsWith("/admin/") ? await admin(req, env, user, path, now, deps, readJson) : await games(req, env, user, path, now, deps, readJson);
      if (out instanceof Answer) return reply(req, env, out.body, out.status);
      if (out) return reply(req, env, out);
    }
    const m = /^\/events\/([\w-]{1,64})$/.exec(path);
    if (m) {
      const id = m[1];
      if (req.method === "GET") {
        const row = await ownEvent(env, user, id);
        const file = row && (await env.FILES.get(eventKey(id, row.version)));
        if (!file) throw new Fail(404, "no-event");
        return reply(req, env, { version: row.version, event: JSON.parse(await file.text()) });
      }
      if (req.method === "PUT") return reply(req, env, await putEvent(req, env, user, id, now));
      if (req.method === "DELETE") {
        const row = await ownEvent(env, user, id);
        if (!row) return reply(req, env, { ok: true });
        const base = parseInt(url.searchParams.get("version"), 10);
        if (base !== row.version) throw new Fail(409, "changed", { version: row.version });
        await env.DB.prepare("DELETE FROM events WHERE id = ?").bind(id).run();
        for (let v = Math.max(1, row.version - KEEP_VERSIONS); v <= row.version; v++) await env.FILES.delete(eventKey(id, v));
        return reply(req, env, { ok: true });
      }
    }
    throw new Fail(404, "no-such-path");
  } catch (e) {
    if (e instanceof Fail) return reply(req, env, { error: e.code, ...e.extra }, e.status);
    console.error(e);
    return reply(req, env, { error: "server" }, 500);
  }
}
