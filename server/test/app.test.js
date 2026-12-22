import { beforeEach, describe, expect, it } from "vitest";
import { handle } from "../src/app.js";
import { fakeD1, fakeR2 } from "./fakes.js";

const CLIENT = "client-123.apps.googleusercontent.com";
const ORIGIN = "https://outdoorescape.github.io";

// A key pair standing in for Google's, and ID tokens signed with it.
const pair = await crypto.subtle.generateKey(
  { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
  true,
  ["sign", "verify"],
);
const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1" };
const b64url = (bytes) => Buffer.from(bytes).toString("base64url");
async function idToken(claims, { kid = "k1", key = pair.privateKey } = {}) {
  const h = b64url(JSON.stringify({ alg: "RS256", kid, typ: "JWT" }));
  const p = b64url(JSON.stringify({ iss: "https://accounts.google.com", aud: CLIENT, exp: Math.floor(NOW / 1000) + 3600, email_verified: true, ...claims }));
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${h}.${p}`));
  return `${h}.${p}.${b64url(new Uint8Array(sig))}`;
}

const NOW = Date.UTC(2026, 11, 22);
let env;
const deps = { now: NOW, google: { getKeys: async () => [jwk] } };
async function call(method, path, { token, body, origin = ORIGIN } = {}) {
  const headers = { Origin: origin };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await handle(new Request(`https://api.test${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env, deps);
  return { status: res.status, body: res.status === 204 ? null : await res.json(), headers: res.headers };
}
const signIn = async (sub, name = "Dana") => (await call("POST", "/auth/google", { body: { credential: await idToken({ sub, name, email: `${sub}@x.org` }) } })).body;
const eventOf = (id, name = "Desert", extra = {}) => ({ id, name, stations: [{ id: "s1", type: "note", answer: "secret", settings: { message: "hi" }, image: null }], ...extra });

beforeEach(() => {
  env = { DB: fakeD1(), FILES: fakeR2(), GOOGLE_CLIENT_ID: CLIENT, ALLOWED_ORIGINS: `${ORIGIN},http://localhost:4799` };
});

describe("signing in", () => {
  it("makes an account from a Google sign-in, and keeps it the next time", async () => {
    const first = await signIn("g-1");
    expect(first.user).toMatchObject({ name: "Dana", email: "g-1@x.org", role: "member" });
    expect(first.token.length).toBeGreaterThan(30);
    const again = await signIn("g-1", "Dana B");
    expect(again.user.id).toBe(first.user.id);
    expect((await call("GET", "/me", { token: again.token })).body.user.name).toBe("Dana B");
    // The session's token is never stored, only its hash.
    const stored = env.DB.raw.prepare("SELECT hash FROM sessions").all().map((r) => r.hash);
    expect(stored).not.toContain(first.token);
  });

  it("turns away a token that isn't Google's, isn't ours or has expired", async () => {
    const other = await crypto.subtle.generateKey(
      { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
      true,
      ["sign", "verify"],
    );
    for (const credential of [
      await idToken({ sub: "x" }, { key: other.privateKey }),
      await idToken({ sub: "x", aud: "someone-else" }),
      await idToken({ sub: "x", exp: Math.floor(NOW / 1000) - 10 }),
      await idToken({ sub: "x", iss: "https://evil.example" }),
      "not.a.token",
    ]) {
      const r = await call("POST", "/auth/google", { body: { credential } });
      expect(r.status).toBe(401);
      expect(r.body.error).toBe("bad-sign-in");
    }
  });

  it("asks for a sign-in, and forgets a signed-out session", async () => {
    expect((await call("GET", "/events")).status).toBe(401);
    expect((await call("GET", "/events", { token: "made-up" })).status).toBe(401);
    const { token } = await signIn("g-1");
    expect((await call("POST", "/auth/signout", { token })).status).toBe(200);
    expect((await call("GET", "/me", { token })).status).toBe(401);
  });

  it("lets only our own pages call it", async () => {
    const ok = await call("OPTIONS", "/events");
    expect(ok.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
    const other = await call("OPTIONS", "/events", { origin: "https://evil.example" });
    expect(other.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it("keeps a blocked user out", async () => {
    const { token, user } = await signIn("g-1");
    env.DB.raw.prepare("UPDATE users SET blocked = 1 WHERE id = ?").run(user.id);
    expect((await call("GET", "/events", { token })).status).toBe(403);
    expect((await call("POST", "/auth/google", { body: { credential: await idToken({ sub: "g-1" }) } })).status).toBe(403);
  });
});

describe("events in an account", () => {
  it("saves an event, lists it, and gives it back whole", async () => {
    const { token } = await signIn("g-1");
    const put = await call("PUT", "/events/ev1", { token, body: { event: eventOf("ev1"), version: 0 } });
    expect(put.body).toEqual({ version: 1 });
    const list = await call("GET", "/events", { token });
    expect(list.body.events).toEqual([expect.objectContaining({ id: "ev1", name: "Desert", version: 1 })]);
    const got = await call("GET", "/events/ev1", { token });
    expect(got.body).toEqual({ version: 1, event: eventOf("ev1") });
  });

  it("refuses a save made on an old version, and says which is current", async () => {
    const { token } = await signIn("g-1");
    await call("PUT", "/events/ev1", { token, body: { event: eventOf("ev1"), version: 0 } });
    await call("PUT", "/events/ev1", { token, body: { event: eventOf("ev1", "Desert 2"), version: 1 } });
    const stale = await call("PUT", "/events/ev1", { token, body: { event: eventOf("ev1", "Old tab"), version: 1 } });
    expect(stale.status).toBe(409);
    expect(stale.body).toEqual({ error: "changed", version: 2 });
    expect((await call("GET", "/events/ev1", { token })).body.event.name).toBe("Desert 2");
    // A second "new" event with an id already used is a clash too.
    expect((await call("PUT", "/events/ev1", { token, body: { event: eventOf("ev1"), version: 0 } })).status).toBe(409);
  });

  it("keeps the last five versions and no more", async () => {
    const { token } = await signIn("g-1");
    for (let v = 0; v < 8; v++) await call("PUT", "/events/ev1", { token, body: { event: eventOf("ev1", `v${v + 1}`), version: v } });
    expect([...env.FILES.files.keys()].sort()).toEqual([4, 5, 6, 7, 8].map((v) => `events/ev1/${v}.json`));
  });

  it("keeps each person's events to themselves", async () => {
    const dana = await signIn("g-1");
    const omer = await signIn("g-2", "Omer");
    await call("PUT", "/events/ev1", { token: dana.token, body: { event: eventOf("ev1"), version: 0 } });
    expect((await call("GET", "/events", { token: omer.token })).body.events).toEqual([]);
    expect((await call("GET", "/events/ev1", { token: omer.token })).status).toBe(403);
    expect((await call("PUT", "/events/ev1", { token: omer.token, body: { event: eventOf("ev1"), version: 1 } })).status).toBe(403);
    expect((await call("DELETE", "/events/ev1?version=1", { token: omer.token })).status).toBe(403);
    expect((await call("GET", "/events/ev1", { token: dana.token })).status).toBe(200);
  });

  it("deletes an event and its files, only on its current version", async () => {
    const { token } = await signIn("g-1");
    await call("PUT", "/events/ev1", { token, body: { event: eventOf("ev1"), version: 0 } });
    await call("PUT", "/events/ev1", { token, body: { event: eventOf("ev1"), version: 1 } });
    expect((await call("DELETE", "/events/ev1?version=1", { token })).status).toBe(409);
    expect((await call("DELETE", "/events/ev1?version=2", { token })).body).toEqual({ ok: true });
    expect((await call("GET", "/events", { token })).body.events).toEqual([]);
    expect(env.FILES.files.size).toBe(0);
  });

  it("takes only what looks like an event", async () => {
    const { token } = await signIn("g-1");
    for (const event of [null, { id: "other", name: "x", stations: [] }, { id: "ev1", stations: [] }, { id: "ev1", name: "x", stations: [{ id: 1 }] }]) {
      const r = await call("PUT", "/events/ev1", { token, body: { event, version: 0 } });
      expect(r.status).toBe(400);
    }
  });
});

describe("try-outs left for a phone", () => {
  const game = { meta: { id: "try-abc", n: 1 }, boxes: ["box"], css: ".sheet{}", test: [{ answer: "x" }] };
  const at = async (ms, fn) => {
    const was = deps.now;
    deps.now = NOW + ms;
    try {
      return await fn();
    } finally {
      deps.now = was;
    }
  };

  it("keeps one for ten minutes, for anyone with its short link", async () => {
    const { token } = await signIn("g-1");
    expect((await call("POST", "/tries", { body: game })).status).toBe(401);
    const left = await call("POST", "/tries", { token, body: game });
    expect(left.status).toBe(200);
    expect(left.body.id).toMatch(/^[a-z0-9]{12}$/);
    expect(left.body.expires).toBe(NOW + 10 * 60 * 1000);
    const got = await at(9 * 60 * 1000, () => call("GET", `/tries/${left.body.id}`));
    expect(got.body).toEqual(game);
    expect(got.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
    expect((await at(11 * 60 * 1000, () => call("GET", `/tries/${left.body.id}`))).body.error).toBe("gone");
    expect(env.FILES.files.size).toBe(0);
    expect((await call("GET", "/tries/nosuchone1")).status).toBe(404);
  });

  it("replaces a person's last one, and sweeps away others whose time is up", async () => {
    const a = (await signIn("g-1")).token;
    const b = (await signIn("g-2", "Noa")).token;
    const first = (await call("POST", "/tries", { token: a, body: game })).body.id;
    const theirs = (await call("POST", "/tries", { token: b, body: game })).body.id;
    const second = (await at(60 * 1000, () => call("POST", "/tries", { token: a, body: game }))).body.id;
    expect((await call("GET", `/tries/${first}`)).status).toBe(404);
    expect((await call("GET", `/tries/${theirs}`)).status).toBe(200);
    await at(10.5 * 60 * 1000, () => call("POST", "/tries", { token: a, body: game }));
    expect([...env.FILES.files.keys()].some((k) => k.endsWith(theirs) || k.endsWith(second))).toBe(false);
    expect((await call("POST", "/tries", { token: a, body: { boxes: "no" } })).status).toBe(400);
  });
});

// A tiny JPEG's first bytes are enough for the server to know it.
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8]);
async function raw(method, path, { token, bytes, now = NOW } = {}) {
  const headers = { Origin: ORIGIN };
  if (token) headers.Authorization = `Bearer ${token}`;
  return handle(new Request(`https://api.test${path}`, { method, headers, body: bytes }), env, { ...deps, now });
}
const DAY = 24 * 60 * 60 * 1000;

describe("photos", () => {
  it("keeps a photo a month, for anyone with its address, and then deletes it", async () => {
    const { token, user } = await signIn("g-1");
    const sent = await (await raw("POST", "/photos", { token, bytes: JPEG })).json();
    expect(sent.id).toMatch(/^[0-9a-f]{40}$/);
    expect(sent.expires).toBe(NOW + 30 * DAY);
    expect(env.FILES.meta.get(`photos/${sent.id}`)).toEqual({ user: user.id, at: String(NOW) });

    const res = await raw("GET", `/photos/${sent.id}`); // no sign-in
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("image/jpeg");
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(JPEG);

    // The same photo again: the same file, and no longer than its month.
    const again = await (await raw("POST", "/photos", { token, bytes: JPEG, now: NOW + 10 * DAY })).json();
    expect(again).toEqual(sent);

    expect((await raw("GET", `/photos/${sent.id}`, { now: NOW + 30 * DAY })).status).toBe(404);
    expect(env.FILES.files.has(`photos/${sent.id}`)).toBe(false);
    // Sent again after that, it's a new month.
    const later = await (await raw("POST", "/photos", { token, bytes: JPEG, now: NOW + 31 * DAY })).json();
    expect(later).toEqual({ id: sent.id, expires: NOW + 61 * DAY });
  });

  it("is swept by the timer when its month is up", async () => {
    const { sweepPhotos } = await import("../src/photos.js");
    const { token } = await signIn("g-1");
    const { id } = await (await raw("POST", "/photos", { token, bytes: JPEG })).json();
    await sweepPhotos(env, NOW + 29 * DAY);
    expect(env.FILES.files.has(`photos/${id}`)).toBe(true);
    await sweepPhotos(env, NOW + 30 * DAY);
    expect(env.FILES.files.has(`photos/${id}`)).toBe(false);
  });

  it("takes only photos, only from someone signed in", async () => {
    const { token } = await signIn("g-1");
    expect((await raw("POST", "/photos", { bytes: JPEG })).status).toBe(401);
    const text = await raw("POST", "/photos", { token, bytes: new TextEncoder().encode("<svg onload=alert(1)>") });
    expect(text.status).toBe(400);
    expect((await text.json()).error).toBe("not-a-photo");
    expect((await raw("GET", "/photos/not-a-photo-id")).status).not.toBe(200);
  });

  it("doesn't keep photos inside a saved event", async () => {
    const { token } = await signIn("g-1");
    const ev = eventOf("ev1");
    ev.stations[0].image = "data:image/jpeg;base64,AAAA";
    ev.stations[0].photo = { id: "a".repeat(40) };
    expect((await call("PUT", "/events/ev1", { token, body: { event: ev, version: 0 } })).status).toBe(200);
    const back = (await call("GET", "/events/ev1", { token })).body.event;
    expect(back.stations[0].image).toBeNull();
    expect(back.stations[0].photo).toEqual({ id: "a".repeat(40) });
  });
});

describe("deleting an account", () => {
  it("deletes its events, photos and sign-ins, and leaves others' events", async () => {
    const dana = await signIn("g-1");
    const noa = await signIn("g-2", "Noa");
    await call("PUT", "/events/mine", { token: dana.token, body: { event: eventOf("mine"), version: 0 } });
    await call("PUT", "/events/theirs", { token: noa.token, body: { event: eventOf("theirs"), version: 0 } });
    env.DB.raw.prepare("INSERT INTO event_organisers (event_id, email, user_id, invited_by, created) VALUES ('theirs', 'g-1@x.org', ?, ?, 1)").run(dana.user.id, noa.user.id);
    const { id } = await (await raw("POST", "/photos", { token: dana.token, bytes: JPEG })).json();

    // It has to be confirmed with the account's email.
    expect((await call("DELETE", "/me", { token: dana.token, body: { confirm: "nope" } })).status).toBe(400);
    expect((await call("DELETE", "/me", { token: dana.token, body: { confirm: "G-1@x.org" } })).body).toEqual({ ok: true });

    expect([...env.FILES.files.keys()].filter((k) => k.startsWith("events/mine") || k.startsWith("photos/"))).toEqual([]);
    expect(env.FILES.files.has("events/theirs/1.json")).toBe(true);
    expect(env.DB.raw.prepare("SELECT count(*) AS n FROM event_organisers").get().n).toBe(0);
    expect(env.DB.raw.prepare("SELECT count(*) AS n FROM users").get().n).toBe(1);
    expect((await call("GET", "/me", { token: dana.token })).status).toBe(401);
    expect((await call("GET", "/events", { token: noa.token })).body.events.map((e) => e.id)).toEqual(["theirs"]);
    expect(id).toBeTruthy();
  });

  it("is refused while it has games on the site", async () => {
    const dana = await signIn("g-1");
    env.DB.raw.prepare("INSERT INTO games (slug, owner_id, created, updated) VALUES ('game-x', ?, 1, 1)").run(dana.user.id);
    const r = await call("DELETE", "/me", { token: dana.token, body: { confirm: "g-1@x.org" } });
    expect(r.status).toBe(409);
    expect(r.body).toEqual({ error: "has-games", games: ["game-x"] });
  });
});

describe("deleting an event", () => {
  it("deletes its live runs, their teams and what they sent", async () => {
    const { token } = await signIn("g-1");
    await call("PUT", "/events/ev1", { token, body: { event: eventOf("ev1"), version: 0 } });
    const db = env.DB.raw;
    db.prepare("INSERT INTO runs (id, game_id, event_id, started_by, kind, stations, state, created) VALUES ('r1', 'g', 'ev1', 'u', 'live', 3, 'on', 1)").run();
    db.prepare("INSERT INTO run_teams (id, run_id, name, key_hash, joined, seen) VALUES ('t1', 'r1', 'Foxes', 'h', 1, 1)").run();
    db.prepare("INSERT INTO run_reports (run_id, team_id, station, text, created) VALUES ('r1', 't1', 1, 'stuck', 1)").run();
    expect((await call("DELETE", "/events/ev1?version=1", { token })).body).toEqual({ ok: true });
    for (const table of ["runs", "run_teams", "run_reports"]) expect(db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n).toBe(0);
  });
});
