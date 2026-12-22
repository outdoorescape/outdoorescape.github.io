// Try-outs on a phone: the studio leaves a try-out here for a few minutes,
// so its link is short (and fits a QR code). The phone takes its own copy
// when it opens the link; this one is deleted soon after.
//
//   POST /tries        { meta, boxes, css, test }  → { id, expires }   signed in
//   GET  /tries/:id                                 → the try-out      no sign-in
//
// Each person has one at a time: a new one replaces the last.

import { Fail } from "./publish.js";

export const TRY_MINUTES = 10;
const MAX_TRY = 10 * 1024 * 1024; // with its puzzle pages and fonts
const key = (id) => `tries/${id}`;
const expired = (obj, now) => !(now - Number(obj?.customMetadata?.at) < TRY_MINUTES * 60 * 1000);

function newId() {
  const abc = "abcdefghijklmnopqrstuvwxyz0123456789";
  return [...crypto.getRandomValues(new Uint8Array(12))].map((b) => abc[b % abc.length]).join("");
}

/** Delete the try-outs whose time is up (and, given a user, all of theirs). */
export async function sweepTries(env, now, userId = null) {
  let cursor;
  do {
    const page = await env.FILES.list({ prefix: "tries/", cursor, include: ["customMetadata"] });
    for (const obj of page.objects) if (expired(obj, now) || (userId != null && obj.customMetadata?.user === String(userId))) await env.FILES.delete(obj.key);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
}

/** A try-out anyone with its link may fetch (before sign-in is asked for). */
export async function fetchTry(env, path, now) {
  const m = /^\/tries\/([a-z0-9]{6,32})$/.exec(path);
  if (!m) return null;
  const obj = await env.FILES.get(key(m[1]));
  if (!obj) throw new Fail(404, "gone");
  if (expired(obj, now)) {
    await env.FILES.delete(key(m[1]));
    throw new Fail(404, "gone");
  }
  return JSON.parse(await obj.text());
}

export async function leaveTry(req, env, user, now, readJson) {
  const game = await readJson(req, MAX_TRY);
  if (!game || typeof game.meta !== "object" || !Array.isArray(game.boxes)) throw new Fail(400, "bad-try");
  await sweepTries(env, now, user.id);
  const id = newId();
  await env.FILES.put(key(id), JSON.stringify(game), { customMetadata: { user: String(user.id), at: String(now) } });
  return { id, expires: now + TRY_MINUTES * 60 * 1000 };
}
