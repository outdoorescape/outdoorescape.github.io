// Publishing games to the games site through the server, so nobody needs a
// GitHub token of their own. The token (a Worker secret, GITHUB_TOKEN) may
// write only to the games repository. The studio still builds the game's
// files; the server checks who may publish to that address, then writes them
// with the same code the studio used with a token.
//
//   GET    /games                           → { games: [{ slug, event_id, updated }] }  mine
//   PUT    /games/:slug    { event, files, entry, remove } → { changed }
//   POST   /games/:slug/restore { sha, entry }           → { changed }
//   DELETE /games/:slug                                  → { ok }
//
// Who may publish: admins, members an admin allowed (users.can_publish), or
// every member when PUBLISH_OPEN is "1". A game's address belongs to whoever
// first published there; games published before the server (no row) only an
// admin may take over.

import { gameExists, publishFiles, PublishError, restoreVersion, unpublish } from "../../app/src/publish/github.js";

export const GAME_FILES = ["game.json", "index.html", "organisers.html", "share.jpg"];
export const MAX_GAME = 24 * 1024 * 1024; // a game's files together, as JSON
const MAX_ENTRY = 16 * 1024;
const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/;

export class Fail extends Error {
  constructor(status, code, extra = {}) {
    super(code);
    Object.assign(this, { status, code, extra });
  }
}

export const mayPublish = (user, env) => !!user && (user.role === "admin" || !!user.can_publish || env.PUBLISH_OPEN === "1");

/** GitHub calls from the Worker: GitHub turns away a request without a User-Agent. */
function github(env, deps) {
  if (!env.GITHUB_TOKEN) throw new Fail(503, "no-publishing");
  const base = deps.github?.fetch || ((url, init) => fetch(url, init));
  const fetchFn = (url, init = {}) => base(url, { ...init, headers: { ...init.headers, "User-Agent": "outdoorescape-server" } });
  return { token: env.GITHUB_TOKEN, fetchFn };
}

// GitHub's own failures: the server's token or the repository is wrong, not the user.
async function onGithub(work) {
  try {
    return await work();
  } catch (e) {
    if (e instanceof PublishError) throw new Fail(e.code === "no-version" ? 404 : 502, e.code === "no-version" ? "no-version" : "github", { reason: e.code });
    throw e;
  }
}

function checkSlug(slug) {
  if (!SLUG.test(slug)) throw new Fail(400, "bad-address");
}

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
 * The game at this address, making it this user's if nobody has it yet.
 * Throws when it is someone else's. With { claim: false }, returns null for
 * an address nobody has and nothing is on.
 */
async function ownGame(env, user, slug, now, gh, { eventId = null, claim = true } = {}) {
  const row = await env.DB.prepare("SELECT * FROM games WHERE slug = ?").bind(slug).first();
  const admin = user.role === "admin";
  if (row) {
    if (row.owner_id !== user.id && !admin) throw new Fail(403, "taken");
    return row;
  }
  // Nobody has it here; a game already on the site came from before the server.
  const there = await onGithub(() => gameExists(slug, gh));
  if (there && !admin) throw new Fail(403, "taken");
  if (!there && !claim) return null;
  await env.DB.prepare("INSERT OR IGNORE INTO games (slug, owner_id, event_id, created, updated) VALUES (?, ?, ?, ?, ?)")
    .bind(slug, user.id, eventId, now, now)
    .run();
  const got = await env.DB.prepare("SELECT * FROM games WHERE slug = ?").bind(slug).first();
  if (got.owner_id !== user.id && !admin) throw new Fail(403, "taken");
  return got;
}

/** Answer a /games request, or null if the path isn't one. */
export async function games(req, env, user, path, now, deps, readJson) {
  if (path === "/games" && req.method === "GET") {
    const { results } = await env.DB.prepare("SELECT slug, event_id, created, updated FROM games WHERE owner_id = ? ORDER BY updated DESC").bind(user.id).all();
    return { games: results };
  }
  const m = /^\/games\/([^/]+)(\/restore)?$/.exec(path);
  if (!m) return null;
  const slug = m[1];
  checkSlug(slug);
  if (!mayPublish(user, env)) throw new Fail(403, "may-not-publish");
  const gh = github(env, deps);

  if (!m[2] && req.method === "PUT") {
    const length = Number(req.headers.get("Content-Length") || 0);
    if (length > MAX_GAME) throw new Fail(413, "too-big");
    const { event = null, files, entry, remove = [] } = await readJson(req, MAX_GAME);
    if (event !== null && (typeof event !== "string" || !/^[\w-]{1,64}$/.test(event))) throw new Fail(400, "bad-event");
    checkFiles(files, remove);
    const clean = checkEntry(entry);
    await ownGame(env, user, slug, now, gh, { eventId: event });
    const changed = await onGithub(() => publishFiles(gh.token, slug, files, clean, { fetchFn: gh.fetchFn, remove }));
    await env.DB.prepare("UPDATE games SET event_id = COALESCE(?, event_id), updated = ? WHERE slug = ?").bind(event, now, slug).run();
    return { changed };
  }
  if (m[2] && req.method === "POST") {
    const { sha, entry } = await readJson(req);
    if (typeof sha !== "string" || !/^[0-9a-f]{7,40}$/.test(sha)) throw new Fail(400, "bad-version");
    const clean = checkEntry(entry);
    if (!(await ownGame(env, user, slug, now, gh, { claim: false }))) throw new Fail(404, "no-game");
    const changed = await onGithub(() => restoreVersion(gh.token, slug, sha, clean, { fetchFn: gh.fetchFn }));
    await env.DB.prepare("UPDATE games SET updated = ? WHERE slug = ?").bind(now, slug).run();
    return { changed };
  }
  if (!m[2] && req.method === "DELETE") {
    const row = await ownGame(env, user, slug, now, gh, { claim: false });
    if (!row) return { ok: true };
    await onGithub(() => unpublish(gh.token, slug, GAME_FILES, { fetchFn: gh.fetchFn }));
    await env.DB.prepare("DELETE FROM games WHERE slug = ?").bind(slug).run();
    return { ok: true };
  }
  throw new Fail(404, "no-such-path");
}
