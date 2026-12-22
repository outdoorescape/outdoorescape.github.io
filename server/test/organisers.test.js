// Co-organisers: invites by email, who may do what, and news in the studio.
import { beforeEach, describe, expect, it } from "vitest";
import { handle } from "../src/app.js";
import { fakeD1, fakeGithub, fakeR2 } from "./fakes.js";

const CLIENT = "client-123.apps.googleusercontent.com";
const NOW = Date.UTC(2026, 11, 22);
const pair = await crypto.subtle.generateKey(
  { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
  true,
  ["sign", "verify"],
);
const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1" };
const b64url = (bytes) => Buffer.from(bytes).toString("base64url");
async function idToken(sub) {
  const h = b64url(JSON.stringify({ alg: "RS256", kid: "k1" }));
  const p = b64url(JSON.stringify({ iss: "https://accounts.google.com", aud: CLIENT, exp: Math.floor(NOW / 1000) + 3600, sub, name: sub, email: `${sub}@x.org` }));
  return `${h}.${p}.${b64url(new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, new TextEncoder().encode(`${h}.${p}`))))}`;
}

let env, gh, clock;
async function call(method, path, { token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const req = new Request(`https://api.test${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const res = await handle(req, env, { now: clock++, google: { getKeys: async () => [jwk] }, github: { fetch: gh.fetch } });
  return { status: res.status, body: await res.json() };
}
async function person(sub, { can = true, admin = false } = {}) {
  const { token, user } = (await call("POST", "/auth/google", { body: { credential: await idToken(sub) } })).body;
  env.DB.raw.prepare("UPDATE users SET can_publish = ?, role = ? WHERE id = ?").run(can ? 1 : 0, admin ? "admin" : "member", user.id);
  return token;
}
const eventOf = (name = "Desert") => ({ id: "ev1", name, stations: [{ id: "s1", type: "note" }] });
const save = (token, version, name) => call("PUT", "/events/ev1", { token, body: { event: eventOf(name), version } });
const game = (title) => ({ event: "ev1", files: [{ name: "game.json", text: "{}" }, { name: "index.html", text: title }], entry: { title } });

beforeEach(() => {
  gh = fakeGithub();
  clock = NOW;
  env = { DB: fakeD1(), FILES: fakeR2(), GOOGLE_CLIENT_ID: CLIENT, ALLOWED_ORIGINS: "", GITHUB_TOKEN: "gh-secret" };
});

describe("co-organisers", () => {
  it("invites by email; once accepted, they open, change and see the event in their list", async () => {
    const dana = await person("dana");
    const omer = await person("omer");
    await save(dana, 0);
    expect((await call("GET", "/events/ev1", { token: omer })).status).toBe(403);

    const list = (await call("POST", "/events/ev1/organisers", { token: dana, body: { email: " Omer@X.org " } })).body;
    expect(list.organisers).toEqual([expect.objectContaining({ email: "omer@x.org", state: "invited" })]);
    expect(list.owner).toMatchObject({ name: "dana" });
    // Invited isn't in yet.
    expect((await call("GET", "/events/ev1", { token: omer })).status).toBe(403);
    expect((await call("GET", "/me", { token: omer })).body.user.news.invites).toBe(1);
    expect((await call("GET", "/invites", { token: omer })).body.invites).toEqual([expect.objectContaining({ event: "ev1", name: "Desert", from: { name: "dana", email: "dana@x.org" } })]);

    expect((await call("POST", "/invites/ev1/accept", { token: omer })).body).toEqual({ ok: true });
    expect((await call("GET", "/me", { token: omer })).body.user.news.invites).toBe(0);
    expect((await call("GET", "/events/ev1", { token: omer })).body.event.name).toBe("Desert");
    expect((await save(omer, 1, "Desert by night")).body).toEqual({ version: 2 });
    const theirs = (await call("GET", "/events", { token: omer })).body.events;
    expect(theirs).toEqual([expect.objectContaining({ id: "ev1", name: "Desert by night", role: "organiser", owner: { name: "dana", email: "dana@x.org" }, updatedBy: "omer" })]);
    expect((await call("GET", "/events", { token: dana })).body.events[0]).toMatchObject({ role: "owner", updatedBy: "omer" });
    expect((await call("GET", "/events/ev1/organisers", { token: omer })).body.organisers[0]).toMatchObject({ name: "omer", state: "joined" });
  });

  it("leaves inviting, removing and deleting to the owner; an organiser can only leave", async () => {
    const dana = await person("dana");
    const omer = await person("omer");
    const noa = await person("noa");
    await save(dana, 0);
    await call("POST", "/events/ev1/organisers", { token: dana, body: { email: "omer@x.org" } });
    await call("POST", "/invites/ev1/accept", { token: omer });
    expect((await call("POST", "/events/ev1/organisers", { token: omer, body: { email: "noa@x.org" } })).body.error).toBe("owner-only");
    await call("POST", "/events/ev1/organisers", { token: dana, body: { email: "noa@x.org" } });
    expect((await call("DELETE", "/events/ev1/organisers/noa%40x.org", { token: omer })).body.error).toBe("owner-only");
    expect((await call("POST", "/invites/ev1/decline", { token: noa })).body).toEqual({ ok: true });

    // Deleting, for an organiser, is leaving: the event stays the owner's.
    expect((await call("DELETE", "/events/ev1?version=1", { token: omer })).body).toEqual({ ok: true, left: true });
    expect((await call("GET", "/events/ev1", { token: omer })).status).toBe(403);
    expect((await call("GET", "/events/ev1", { token: dana })).status).toBe(200);
    expect((await call("GET", "/events/ev1/organisers", { token: dana })).body.organisers).toEqual([]);
  });

  it("lets the owner remove an organiser, and deleting the event ends every invite", async () => {
    const dana = await person("dana");
    const omer = await person("omer");
    await save(dana, 0);
    await call("POST", "/events/ev1/organisers", { token: dana, body: { email: "omer@x.org" } });
    await call("POST", "/invites/ev1/accept", { token: omer });
    await call("DELETE", "/events/ev1/organisers/omer%40x.org", { token: dana });
    expect((await call("GET", "/events/ev1", { token: omer })).status).toBe(403);
    await call("POST", "/events/ev1/organisers", { token: dana, body: { email: "omer@x.org" } });
    expect((await call("DELETE", "/events/ev1?version=1", { token: dana })).body).toEqual({ ok: true });
    expect((await call("GET", "/invites", { token: omer })).body.invites).toEqual([]);
  });

  it("turns away a bad invite", async () => {
    const dana = await person("dana");
    const omer = await person("omer");
    await save(dana, 0);
    expect((await call("POST", "/events/ev1/organisers", { token: dana, body: { email: "nope" } })).body.error).toBe("bad-email");
    expect((await call("POST", "/events/ev1/organisers", { token: dana, body: { email: "dana@x.org" } })).body.error).toBe("not-yourself");
    expect((await call("POST", "/events/ev1/organisers", { token: omer, body: { email: "x@x.org" } })).status).toBe(403);
    expect((await call("POST", "/invites/ev1/accept", { token: omer })).body.error).toBe("no-invite");
    for (let i = 0; i < 20; i++) await call("POST", "/events/ev1/organisers", { token: dana, body: { email: `p${i}@x.org` } });
    expect((await call("POST", "/events/ev1/organisers", { token: dana, body: { email: "one-more@x.org" } })).body.error).toBe("too-many-organisers");
  });

  it("lets an organiser publish the event's game, and move it, at the owner's address", async () => {
    const dana = await person("dana");
    const omer = await person("omer");
    const noa = await person("noa");
    await save(dana, 0);
    await call("PUT", "/games/desert", { token: dana, body: game("Dana's") });
    expect((await call("PUT", "/games/desert", { token: omer, body: game("Omer's") })).body.error).toBe("taken");
    await call("POST", "/events/ev1/organisers", { token: dana, body: { email: "omer@x.org" } });
    await call("POST", "/invites/ev1/accept", { token: omer });
    expect((await call("PUT", "/games/desert", { token: omer, body: game("Omer's") })).status).toBe(200);
    expect(gh.text("desert/index.html")).toBe("Omer's");
    await call("PUT", "/games/desert-2", { token: omer, body: { ...game("Moved"), replaces: "desert" } });
    expect(gh.text("desert/index.html")).toBeNull();
    // Someone else still can't.
    expect((await call("PUT", "/games/desert-2", { token: noa, body: game("Noa's") })).body.error).toBe("taken");
  });

  it("sends an organiser who may not publish for approval, and the approval publishes at the owner's address", async () => {
    const dana = await person("dana");
    const omer = await person("omer", { can: false });
    const ada = await person("ada", { admin: true });
    await save(dana, 0);
    await call("PUT", "/games/desert", { token: dana, body: game("Dana's") });
    await call("POST", "/events/ev1/organisers", { token: dana, body: { email: "omer@x.org" } });
    await call("POST", "/invites/ev1/accept", { token: omer });
    const sent = await call("PUT", "/games/desert", { token: omer, body: game("Omer's") });
    expect(sent.status).toBe(202);
    await call("POST", `/admin/requests/${sent.body.request.id}/approve`, { token: ada });
    expect(gh.text("desert/index.html")).toBe("Omer's");
  });
});

describe("news in the studio", () => {
  it("counts decisions on my games until I've seen them", async () => {
    const omer = await person("omer", { can: false });
    const ada = await person("ada", { admin: true });
    const sent = (await call("PUT", "/games/desert", { token: omer, body: game("Desert") })).body.request;
    expect((await call("GET", "/me", { token: ada })).body.user.news).toEqual({ invites: 0, decided: 0, waiting: 1 });
    await call("POST", `/admin/requests/${sent.id}/reject`, { token: ada, body: { note: "no" } });
    expect((await call("GET", "/me", { token: omer })).body.user.news).toEqual({ invites: 0, decided: 1 });
    await call("POST", "/news/seen", { token: omer });
    expect((await call("GET", "/me", { token: omer })).body.user.news.decided).toBe(0);
  });
});
