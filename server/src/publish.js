// Publishing games to the games site through the server, so nobody needs a
// GitHub token of their own. The token (a Worker secret, GITHUB_TOKEN) may
// write only to the games repository. The studio still builds the game's
// files; the server checks who may publish to that address, then writes them
// with the same code the studio used with a token.
//
//   GET    /games                    → { games: [{ slug, event_id, created, updated }] }  mine
//   PUT    /games/:slug    { event, files, entry, remove, replaces }
//                                    → { changed }                 published
//                                    → 202 { waiting: true, request }  waits for an admin
//   POST   /games/:slug/restore { sha, entry } → { changed }
//   DELETE /games/:slug              → { ok }
//   GET    /games/requests           → { requests }   mine, newest first
//   DELETE /games/requests/:id       → { ok }         withdraw one still waiting
//
// Who publishes straight away: admins, members an admin allowed
// (users.can_publish), or every member when PUBLISH_OPEN is "1". Anyone else
// signed in sends a request, which an admin approves or turns down (admin.js).
// A game's address belongs to whoever first published there; games published
// before the server (no row) only an admin may take over. An owner may always
// take their game down or put back one of its earlier versions.

import { eventRole } from "./access.js";
import { gameExists, publishFiles, PublishError, restoreVersion, unpublish } from "../../app/src/publish/github.js";

export const GAME_FILES = ["game.json", "index.html", "organisers.html", "share.jpg"];
export const MAX_GAME = 24 * 1024 * 1024; // a game's files together, as JSON
const MAX_ENTRY = 16 * 1024;
const MAX_WAITING = 5; // requests one member may have waiting at once
const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/;

export class Fail extends Error {
  constructor(status, code, extra = {}) {
    super(code);
    Object.assign(this, { status, code, extra });
  }
}

/** An answer with a status other than 200. */
export class Answer {
  constructor(status, body) {
    Object.assign(this, { status, body });
  }
}

export const mayPublish = (user, env) => !!user && (user.role === "admin" || !!user.can_publish || env.PUBLISH_OPEN === "1");

export function randomId(bytes = 16) {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** GitHub calls from the Worker: GitHub turns away a request without a User-Agent. */
export function github(env, deps) {
  if (!env.GITHUB_TOKEN) throw new Fail(503, "no-publishing");
  const base = deps.github?.fetch || ((url, init) => fetch(url, init));
  const fetchFn = (url, init = {}) => base(url, { ...init, headers: { ...init.headers, "User-Agent": "outdoorescape-server" } });
  return { token: env.GITHUB_TOKEN, fetchFn };
}

// GitHub's own failures: the server's token or the repository is wrong, not the user.
export async function onGithub(work) {
  try {
    return await work();
  } catch (e) {
    if (e instanceof PublishError) throw new Fail(e.code === "no-version" ? 404 : 502, e.code === "no-version" ? "no-version" : "github", { reason: e.code });
    throw e;
  }
}

const checkSlug = (slug) => {
  if (typeof slug !== "string" || !SLUG.test(slug)) throw new Fail(400, "bad-address");
};

function checkEntry(entry) {
  if (!entry || typeof entry !== "object" || Array.isArray(entry) || JSON.stringify(entry).length > MAX_ENTRY) throw new Fail(400, "bad-entry");
  // The server keeps the dates; the rest is what the gallery shows.
  const { slug, created, updated, ...rest } = entry;
  return rest;
}

function checkFiles(files, remove) {
  const names = new Set();
  const ok =
    Array.isArray(files) &&
    files.length > 0 &&
    files.every((f) => {
      if (!f || !GAME_FILES.includes(f.name) || names.has(f.name)) return false;
      names.add(f.name);
      return f.name === "share.jpg" ? typeof f.b64 === "string" && /^[A-Za-z0-9+/=\s]*$/.test(f.b64) && f.text === undefined : typeof f.text === "string" && f.b64 === undefined;
    }) &&
    names.has("game.json") &&
    Array.isArray(remove) &&
    remove.every((n) => GAME_FILES.includes(n) && !names.has(n));
  if (!ok) throw new Fail(400, "bad-files");
}

/**
 * Whose is this address? Returns the games row, or null when nobody has it
 * and no game is there. Throws "taken" when it isn't `user`'s (an admin may
 * take over a game from before the server, which then becomes theirs).
 */
async function addressFor(env, user, slug, now, gh, { claim = false, eventId = null } = {}) {
  const row = await env.DB.prepare("SELECT * FROM games WHERE slug = ?").bind(slug).first();
  const admin = user.role === "admin";
  if (row) {
    if (row.owner_id !== user.id && !admin && !(await eventRole(env, user.id, row.event_id))) throw new Fail(403, "taken");
    return row;
  }
  // Nobody has it here; a game already on the site came from before the server.
  const there = await onGithub(() => gameExists(slug, gh));
  if (there && !admin) throw new Fail(403, "taken");
  if (!there && !claim) return null;
  return claimAddress(env, user.id, slug, now, eventId, { admin });
}

async function claimAddress(env, ownerId, slug, now, eventId, { admin = false } = {}) {
  await env.DB.prepare("INSERT OR IGNORE INTO games (slug, owner_id, event_id, created, updated) VALUES (?, ?, ?, ?, ?)")
    .bind(slug, ownerId, eventId, now, now)
    .run();
  const got = await env.DB.prepare("SELECT * FROM games WHERE slug = ?").bind(slug).first();
  if (got.owner_id !== ownerId && !admin) throw new Fail(403, "taken");
  return got;
}

/**
 * Write a game to the site for its owner, and take its old address down.
 * Used by a publisher's own publish and by an admin's approval.
 */
export async function writeGame(env, gh, { ownerId, slug, eventId, files, entry, remove, replaces, now }) {
  const changed = await onGithub(() => publishFiles(gh.token, slug, files, entry, { fetchFn: gh.fetchFn, remove }));
  await env.DB.prepare("UPDATE games SET event_id = COALESCE(?, event_id), updated = ? WHERE slug = ?").bind(eventId, now, slug).run();
  if (replaces && replaces !== slug) {
    const old = await env.DB.prepare("SELECT owner_id, event_id FROM games WHERE slug = ?").bind(replaces).first();
    if (old && (old.owner_id === ownerId || (await eventRole(env, ownerId, old.event_id)))) {
      await onGithub(() => unpublish(gh.token, replaces, GAME_FILES, { fetchFn: gh.fetchFn }));
      await env.DB.prepare("DELETE FROM games WHERE slug = ?").bind(replaces).run();
    }
  }
  return changed;
}

/** Make the address the requester's (for an admin's approval): fails if it's someone else's by now. */
export async function addressForRequest(env, gh, req, now) {
  const row = await env.DB.prepare("SELECT owner_id, event_id FROM games WHERE slug = ?").bind(req.slug).first();
  if (row) {
    if (row.owner_id !== req.user_id && !(await eventRole(env, req.user_id, row.event_id))) throw new Fail(409, "taken");
    return;
  }
  if (await onGithub(() => gameExists(req.slug, gh))) throw new Fail(409, "taken");
  await claimAddress(env, req.user_id, req.slug, now, req.event_id);
}

export const requestKey = (id) => `requests/${id}.json`;
const publicRequest = (r) => ({
  id: r.id,
  slug: r.slug,
  event: r.event_id,
  title: r.title,
  state: r.state,
  note: r.note || "",
  created: r.created,
  decided: r.decided || null,
});

/** Set a request aside (withdrawn, or superseded by a newer one) and drop its files. */
export async function closeRequest(env, id, state, now, { by = null, note = null } = {}) {
  await env.DB.prepare("UPDATE publish_requests SET state = ?, decided = ?, decided_by = ?, note = COALESCE(?, note) WHERE id = ? AND state = 'waiting'")
    .bind(state, now, by, note, id)
    .run();
  await env.FILES.delete(requestKey(id));
}

async function sendRequest(env, user, slug, now, body) {
  const { event, files, entry, remove, replaces } = body;
  // A newer request for the same address replaces the one waiting.
  const { results: waiting } = await env.DB.prepare("SELECT id, slug FROM publish_requests WHERE user_id = ? AND state = 'waiting'").bind(user.id).all();
  for (const w of waiting.filter((w) => w.slug === slug)) await closeRequest(env, w.id, "withdrawn", now);
  if (waiting.filter((w) => w.slug !== slug).length >= MAX_WAITING) throw new Fail(429, "too-many-waiting");
  const id = randomId(12);
  const text = JSON.stringify({ files, remove });
  await env.FILES.put(requestKey(id), text);
  await env.DB.prepare(
    "INSERT INTO publish_requests (id, slug, user_id, event_id, replaces, title, entry, size, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  )
    .bind(id, slug, user.id, event, replaces, String(entry.title || slug).slice(0, 200), JSON.stringify(entry), text.length, now)
    .run();
  const row = await env.DB.prepare("SELECT * FROM publish_requests WHERE id = ?").bind(id).first();
  return { waiting: true, request: publicRequest(row) };
}

/** Answer a /games request, or null if the path isn't one. */
export async function games(req, env, user, path, now, deps, readJson) {
  if (path === "/games" && req.method === "GET") {
    const { results } = await env.DB.prepare("SELECT slug, event_id, created, updated FROM games WHERE owner_id = ? ORDER BY updated DESC").bind(user.id).all();
    return { games: results };
  }
  if (path === "/games/requests" && req.method === "GET") {
    const { results } = await env.DB.prepare("SELECT * FROM publish_requests WHERE user_id = ? ORDER BY created DESC LIMIT 100").bind(user.id).all();
    return { requests: results.map(publicRequest) };
  }
  const r = /^\/games\/requests\/([\w-]{1,32})$/.exec(path);
  if (r && req.method === "DELETE") {
    const row = await env.DB.prepare("SELECT * FROM publish_requests WHERE id = ?").bind(r[1]).first();
    if (!row || row.user_id !== user.id) throw new Fail(404, "no-request");
    if (row.state === "waiting") await closeRequest(env, row.id, "withdrawn", now);
    return { ok: true };
  }
  const m = /^\/games\/([^/]+)(\/restore)?$/.exec(path);
  if (!m) return null;
  const slug = m[1];
  checkSlug(slug);
  const gh = github(env, deps);

  if (!m[2] && req.method === "PUT") {
    const length = Number(req.headers.get("Content-Length") || 0);
    if (length > MAX_GAME) throw new Fail(413, "too-big");
    const { event = null, files, entry, remove = [], replaces = null } = await readJson(req, MAX_GAME);
    if (event !== null && (typeof event !== "string" || !/^[\w-]{1,64}$/.test(event))) throw new Fail(400, "bad-event");
    if (replaces !== null) checkSlug(replaces);
    checkFiles(files, remove);
    const clean = checkEntry(entry);
    const body = { event, files, entry: clean, remove, replaces };
    if (!mayPublish(user, env)) {
      // Not theirs to publish straight away: check the address is free for them, then wait for an admin.
      await addressFor(env, user, slug, now, gh);
      return new Answer(202, await sendRequest(env, user, slug, now, body));
    }
    await addressFor(env, user, slug, now, gh, { claim: true, eventId: event });
    return { changed: await writeGame(env, gh, { ownerId: user.id, slug, eventId: event, files, entry: clean, remove, replaces, now }) };
  }
  if (m[2] && req.method === "POST") {
    const { sha, entry } = await readJson(req);
    if (typeof sha !== "string" || !/^[0-9a-f]{7,40}$/.test(sha)) throw new Fail(400, "bad-version");
    const clean = checkEntry(entry);
    if (!(await addressFor(env, user, slug, now, gh))) throw new Fail(404, "no-game");
    const changed = await onGithub(() => restoreVersion(gh.token, slug, sha, clean, { fetchFn: gh.fetchFn }));
    await env.DB.prepare("UPDATE games SET updated = ? WHERE slug = ?").bind(now, slug).run();
    return { changed };
  }
  if (!m[2] && req.method === "DELETE") {
    const row = await addressFor(env, user, slug, now, gh);
    if (!row) return { ok: true };
    await onGithub(() => unpublish(gh.token, slug, GAME_FILES, { fetchFn: gh.fetchFn }));
    await env.DB.prepare("DELETE FROM games WHERE slug = ?").bind(slug).run();
    return { ok: true };
  }
  throw new Fail(404, "no-such-path");
}
