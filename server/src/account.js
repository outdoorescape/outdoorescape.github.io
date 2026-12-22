// Deleting an account, and everything kept for it:
//
//   DELETE /me   { confirm: "<the account's email>" }  → { ok }
//
// Its events (every saved version), their co-organisers, live runs and the
// teams' reports, the events it co-organises (it leaves them), its publishing
// requests, try-outs, photos and sign-ins. Games it published on the site stay
// public until they're taken down, so while it has any, it's refused
// (409 "has-games", with their addresses): take them down first.

import { Fail, requestKey } from "./publish.js";
import { sweepPhotos } from "./photos.js";
import { sweepTries } from "./tries.js";

const KEEP_VERSIONS = 5; // as app.js keeps them
const eventKey = (id, version) => `events/${id}/${version}.json`;

export async function deleteAccount(req, env, user, now, readJson) {
  const { confirm } = (await readJson(req)) || {};
  if (String(confirm || "").trim().toLowerCase() !== String(user.email || "").toLowerCase()) throw new Fail(400, "confirm");
  const all = async (sql, ...args) => (await env.DB.prepare(sql).bind(...args).all()).results || [];
  const run = (sql, ...args) => env.DB.prepare(sql).bind(...args).run();

  const games = await all("SELECT slug FROM games WHERE owner_id = ?", user.id);
  if (games.length) throw new Fail(409, "has-games", { games: games.map((g) => g.slug) });

  for (const ev of await all("SELECT id, version FROM events WHERE owner_id = ?", user.id)) {
    for (const r of await all("SELECT id FROM runs WHERE event_id = ?", ev.id)) {
      await run("DELETE FROM run_reports WHERE run_id = ?", r.id);
      await run("DELETE FROM run_teams WHERE run_id = ?", r.id);
    }
    await run("DELETE FROM runs WHERE event_id = ?", ev.id);
    await run("DELETE FROM event_organisers WHERE event_id = ?", ev.id);
    for (let v = Math.max(1, ev.version - KEEP_VERSIONS); v <= ev.version; v++) await env.FILES.delete(eventKey(ev.id, v));
    await run("DELETE FROM events WHERE id = ?", ev.id);
  }
  // Others' events: it leaves them (and invites to it go).
  await run("DELETE FROM event_organisers WHERE user_id = ? OR lower(email) = ?", user.id, String(user.email || "").toLowerCase());
  for (const r of await all("SELECT id FROM publish_requests WHERE user_id = ?", user.id)) await env.FILES.delete(requestKey(r.id));
  await run("DELETE FROM publish_requests WHERE user_id = ?", user.id);
  await run("UPDATE publish_requests SET decided_by = NULL WHERE decided_by = ?", user.id);
  await run("UPDATE events SET updated_by = NULL WHERE updated_by = ?", user.id);
  await sweepTries(env, now, user.id);
  await sweepPhotos(env, now, user.id);
  await run("DELETE FROM sessions WHERE user_id = ?", user.id);
  await run("DELETE FROM users WHERE id = ?", user.id);
  return { ok: true };
}
