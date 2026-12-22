// Photos the studio adds to challenges (a map, a jigsaw, a close-up…). They
// are kept here, apart from the events and never in the published games'
// files on GitHub, and for a month at most: PHOTO_DAYS after a photo comes,
// it's deleted (the studio keeps its own copy, and sends it again when it's
// needed after that).
//
//   POST /photos      the photo's bytes (JPEG, PNG or WebP)  → { id, expires }   signed in
//   GET  /photos/:id  the photo                                                 no sign-in
//
// A photo's id is its content's hash: the same photo twice is one file, and
// an id can't be guessed. Sending one that's here already doesn't make it last
// longer.

import { Fail } from "./publish.js";

export const PHOTO_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;
export const MAX_PHOTO = 4 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];
const key = (id) => `photos/${id}`;
const expiresOf = (obj) => Number(obj?.customMetadata?.at) + PHOTO_DAYS * DAY;
const expired = (obj, now) => !(now < expiresOf(obj));

async function hashOf(bytes) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...digest.slice(0, 20)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// What the bytes really are (by their first bytes), whatever the request says.
function sniff(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  return "";
}

export async function addPhoto(req, env, user, now) {
  const length = Number(req.headers.get("Content-Length") || 0);
  if (length > MAX_PHOTO) throw new Fail(413, "too-big");
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length > MAX_PHOTO) throw new Fail(413, "too-big");
  const type = sniff(bytes);
  if (!TYPES.includes(type)) throw new Fail(400, "not-a-photo");
  const id = await hashOf(bytes);
  const here = await env.FILES.head(key(id));
  if (here && !expired(here, now)) return { id, expires: expiresOf(here) };
  await env.FILES.put(key(id), bytes, { httpMetadata: { contentType: type }, customMetadata: { user: String(user.id), at: String(now) } });
  return { id, expires: now + PHOTO_DAYS * DAY };
}

/** The photo as a response (with CORS open to all: it's shown on any page), or null for another path. */
export async function photoResponse(env, path, now) {
  const m = /^\/photos\/([0-9a-f]{40})$/.exec(path);
  if (!m) return null;
  const obj = await env.FILES.get(key(m[1]));
  if (!obj) throw new Fail(404, "gone");
  if (expired(obj, now)) {
    await env.FILES.delete(key(m[1]));
    throw new Fail(404, "gone");
  }
  const left = Math.max(0, Math.floor((expiresOf(obj) - now) / 1000));
  return new Response(obj.body, {
    headers: {
      "Content-Type": obj.httpMetadata?.contentType || "application/octet-stream",
      "Cache-Control": `public, max-age=${Math.min(left, 7 * 24 * 3600)}`,
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Expose-Headers": "X-Expires", // the phone keeps it only until then
      "X-Content-Type-Options": "nosniff",
      "X-Expires": String(expiresOf(obj)),
    },
  });
}

/** Delete the photos whose month is up (and, given a user, all they sent). */
export async function sweepPhotos(env, now, userId = null) {
  let cursor;
  do {
    const page = await env.FILES.list({ prefix: "photos/", cursor, include: ["customMetadata"] });
    for (const obj of page.objects) if (expired(obj, now) || (userId != null && obj.customMetadata?.user === String(userId))) await env.FILES.delete(obj.key);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
}
