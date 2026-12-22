// Publishing through the server, against a stand-in for GitHub's API.
import { beforeEach, describe, expect, it } from "vitest";
import { handle } from "../src/app.js";
import { fakeD1, fakeR2, fakeGithub } from "./fakes.js";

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
  const p = b64url(JSON.stringify({ iss: "https://accounts.google.com", aud: CLIENT, exp: Math.floor(NOW / 1000) + 3600, sub, name: sub }));
  return `${h}.${p}.${b64url(new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, new TextEncoder().encode(`${h}.${p}`))))}`;
}

let env, gh;
async function call(method, path, { token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const req = new Request(`https://api.test${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const res = await handle(req, env, { now: NOW, google: { getKeys: async () => [jwk] }, github: { fetch: gh.fetch } });
  return { status: res.status, body: await res.json() };
}
async function member(sub, { can = true, admin = false } = {}) {
  const { token, user } = (await call("POST", "/auth/google", { body: { credential: await idToken(sub) } })).body;
  env.DB.raw.prepare("UPDATE users SET can_publish = ?, role = ? WHERE id = ?").run(can ? 1 : 0, admin ? "admin" : "member", user.id);
  return token;
}
const game = (title = "Desert", extra = {}) => ({
  event: "ev1",
  files: [
    { name: "game.json", text: JSON.stringify({ v: 1, title }) },
    { name: "index.html", text: `<h1>${title}</h1>` },
    { name: "share.jpg", b64: "AAEC" },
  ],
  entry: { title, stations: 3 },
  ...extra,
});

beforeEach(() => {
  gh = fakeGithub();
  env = { DB: fakeD1(), FILES: fakeR2(), GOOGLE_CLIENT_ID: CLIENT, ALLOWED_ORIGINS: "", GITHUB_TOKEN: "gh-secret" };
});

describe("publishing through the server", () => {
  it("writes the game's files and its line in games.json, with the server's token", async () => {
    const token = await member("dana");
    const r = await call("PUT", "/games/desert", { token, body: game() });
    expect(r.body.changed).toEqual(["game.json", "index.html", "share.jpg", "games.json"]);
    expect(gh.text("desert/index.html")).toBe("<h1>Desert</h1>");
    expect(gh.files.get("desert/share.jpg")).toBe("AAEC");
    expect(JSON.parse(gh.text("games.json"))).toEqual([expect.objectContaining({ slug: "desert", title: "Desert", stations: 3 })]);
    // Every call carried the token and a User-Agent (GitHub turns away a request without one).
    expect(gh.calls.every((c) => c.auth === "Bearer gh-secret" && c.agent)).toBe(true);
    expect((await call("GET", "/games", { token })).body.games).toEqual([expect.objectContaining({ slug: "desert", event_id: "ev1" })]);
    // Publishing again, unchanged, changes nothing but may move nothing.
    expect((await call("PUT", "/games/desert", { token, body: game() })).body.changed).toEqual([]);
  });

  it("tells the studio who may publish", async () => {
    const yes = await member("dana");
    const no = await member("omer", { can: false });
    expect((await call("GET", "/me", { token: yes })).body.user.canPublish).toBe(true);
    expect((await call("GET", "/me", { token: no })).body.user.canPublish).toBe(false);
    env.PUBLISH_OPEN = "1";
    expect((await call("GET", "/me", { token: no })).body.user.canPublish).toBe(true);
    expect((await call("PUT", "/games/desert", { token: no, body: game() })).status).toBe(200);
  });

  it("keeps a game's address to whoever published there first", async () => {
    const dana = await member("dana");
    const omer = await member("omer");
    await call("PUT", "/games/desert", { token: dana, body: game() });
    const r = await call("PUT", "/games/desert", { token: omer, body: game("Mine now") });
    expect(r).toEqual({ status: 403, body: { error: "taken" } });
    expect((await call("DELETE", "/games/desert", { token: omer })).status).toBe(403);
    expect(gh.text("desert/index.html")).toBe("<h1>Desert</h1>");
  });

  it("leaves games from before the server to an admin, who can take them over", async () => {
    gh.files.set("old/game.json", Buffer.from("{}").toString("base64"));
    const dana = await member("dana");
    const admin = await member("ada", { admin: true });
    expect((await call("PUT", "/games/old", { token: dana, body: game() })).body.error).toBe("taken");
    expect((await call("DELETE", "/games/old", { token: dana })).body.error).toBe("taken");
    expect((await call("PUT", "/games/old", { token: admin, body: game("Old") })).status).toBe(200);
    expect((await call("GET", "/games", { token: admin })).body.games.map((g) => g.slug)).toEqual(["old"]);
  });

  it("takes a game down: its files and its line in games.json", async () => {
    const token = await member("dana");
    await call("PUT", "/games/desert", { token, body: game() });
    await call("PUT", "/games/other", { token, body: game("Other") });
    expect((await call("DELETE", "/games/desert", { token })).body).toEqual({ ok: true });
    expect([...gh.files.keys()].filter((k) => k.startsWith("desert/"))).toEqual([]);
    expect(JSON.parse(gh.text("games.json")).map((g) => g.slug)).toEqual(["other"]);
    expect((await call("GET", "/games", { token })).body.games.map((g) => g.slug)).toEqual(["other"]);
    // Nothing there: nothing to do.
    expect((await call("DELETE", "/games/nothing", { token })).body).toEqual({ ok: true });
  });

  it("puts an earlier version back", async () => {
    const token = await member("dana");
    await call("PUT", "/games/desert", { token, body: game("First") });
    const sha = gh.head;
    await call("PUT", "/games/desert", { token, body: game("Second") });
    const r = await call("POST", "/games/desert/restore", { token, body: { sha, entry: { title: "First" } } });
    expect(r.body.changed).toContain("index.html");
    expect(gh.text("desert/index.html")).toBe("<h1>First</h1>");
    expect((await call("POST", "/games/nothing/restore", { token, body: { sha, entry: {} } })).body.error).toBe("no-game");
  });

  it("takes only a game's own files, at a proper address", async () => {
    const token = await member("dana");
    const bad = [
      ["/games/Desert", game()],
      ["/games/-x", game()],
      ["/games/a..b", game()],
      ["/games/desert", game("x", { files: [{ name: "../index.html", text: "x" }, { name: "game.json", text: "{}" }] })],
      ["/games/desert", game("x", { files: [{ name: "index.html", text: "x" }] })],
      ["/games/desert", game("x", { files: [{ name: "game.json", text: "{}" }, { name: "evil.js", text: "x" }] })],
      ["/games/desert", game("x", { files: [{ name: "game.json", text: "{}" }, { name: "share.jpg", text: "x" }] })],
      ["/games/desert", game("x", { remove: ["games.json"] })],
      ["/games/desert", game("x", { entry: "x" })],
      ["/games/desert", game("x", { event: "../x" })],
    ];
    for (const [path, body] of bad) expect((await call("PUT", path, { token, body })).status).toBe(400);
    expect(gh.files.size).toBe(0);
  });

  it("says so when publishing isn't set up, or GitHub refuses the server's token", async () => {
    const token = await member("dana");
    delete env.GITHUB_TOKEN;
    expect((await call("PUT", "/games/desert", { token, body: game() })).body.error).toBe("no-publishing");
    env.GITHUB_TOKEN = "wrong";
    const r = await call("PUT", "/games/desert", { token, body: game() });
    expect(r).toEqual({ status: 502, body: { error: "github", reason: "bad-token" } });
  });
});

describe("members who may not publish on their own", () => {
  const admin = () => member("ada", { admin: true });
  const send = async (token, slug = "desert", body = game()) => call("PUT", `/games/${slug}`, { token, body });

  it("sends a request, which waits with its files and publishes nothing", async () => {
    const omer = await member("omer", { can: false });
    const r = await send(omer);
    expect(r.status).toBe(202);
    expect(r.body).toMatchObject({ waiting: true, request: { slug: "desert", title: "Desert", state: "waiting", event: "ev1" } });
    expect(gh.files.size).toBe(0);
    expect(env.FILES.files.has(`requests/${r.body.request.id}.json`)).toBe(true);
    expect((await call("GET", "/games/requests", { token: omer })).body.requests.map((q) => q.state)).toEqual(["waiting"]);
  });

  it("keeps one request per address: a newer one replaces it", async () => {
    const omer = await member("omer", { can: false });
    const first = (await send(omer)).body.request;
    await send(omer, "desert", game("Desert 2"));
    const mine = (await call("GET", "/games/requests", { token: omer })).body.requests;
    expect(mine.map((q) => [q.title, q.state])).toEqual([["Desert 2", "waiting"], ["Desert", "withdrawn"]]);
    expect(env.FILES.files.has(`requests/${first.id}.json`)).toBe(false);
  });

  it("lets an admin look, then approve: published for the member, whose game it is", async () => {
    const omer = await member("omer", { can: false });
    const ada = await admin();
    const { id } = (await send(omer)).body.request;
    expect((await call("GET", "/me", { token: ada })).body.user.waiting).toBe(1);
    const list = (await call("GET", "/admin/requests", { token: ada })).body.requests;
    expect(list).toEqual([expect.objectContaining({ id, slug: "desert", user: expect.objectContaining({ name: "omer" }) })]);
    const look = (await call("GET", `/admin/requests/${id}`, { token: ada })).body;
    expect(look.files.find((f) => f.name === "index.html").text).toBe("<h1>Desert</h1>");

    expect((await call("POST", `/admin/requests/${id}/approve`, { token: ada })).body.changed).toContain("index.html");
    expect(gh.text("desert/index.html")).toBe("<h1>Desert</h1>");
    expect((await call("GET", "/games", { token: omer })).body.games.map((g) => g.slug)).toEqual(["desert"]);
    expect((await call("GET", "/games/requests", { token: omer })).body.requests[0].state).toBe("approved");
    expect((await call("GET", "/me", { token: ada })).body.user.waiting).toBe(0);
    // Decided once only; and the owner may take their game down themselves.
    expect((await call("POST", `/admin/requests/${id}/approve`, { token: ada })).status).toBe(409);
    expect((await call("DELETE", "/games/desert", { token: omer })).body).toEqual({ ok: true });
    expect(gh.text("desert/index.html")).toBeNull();
  });

  it("lets an admin turn one down, with a word to the member", async () => {
    const omer = await member("omer", { can: false });
    const ada = await admin();
    const { id } = (await send(omer)).body.request;
    expect((await call("POST", `/admin/requests/${id}/reject`, { token: ada, body: { note: "Please add a lead" } })).body).toEqual({ ok: true });
    expect((await call("GET", "/games/requests", { token: omer })).body.requests[0]).toMatchObject({ state: "rejected", note: "Please add a lead" });
    expect(gh.files.size).toBe(0);
    expect(env.FILES.files.size).toBe(0);
    expect((await call("GET", "/admin/requests?state=done", { token: ada })).body.requests[0]).toMatchObject({ id, decidedBy: "ada" });
  });

  it("moves an approved game from its old address", async () => {
    const omer = await member("omer", { can: false });
    const ada = await admin();
    await call("POST", `/admin/requests/${(await send(omer, "old-name")).body.request.id}/approve`, { token: ada });
    const { id } = (await send(omer, "new-name", game("Desert", { replaces: "old-name" }))).body.request;
    expect(gh.text("old-name/index.html")).not.toBeNull();
    await call("POST", `/admin/requests/${id}/approve`, { token: ada });
    expect(gh.text("old-name/index.html")).toBeNull();
    expect(gh.text("new-name/index.html")).not.toBeNull();
    expect(JSON.parse(gh.text("games.json")).map((g) => g.slug)).toEqual(["new-name"]);
  });

  it("can't ask for someone else's address, or leave a request that has since lost it", async () => {
    const dana = await member("dana");
    const omer = await member("omer", { can: false });
    const ada = await admin();
    const { id } = (await send(omer)).body.request;
    await send(dana); // Dana publishes there first.
    expect((await call("POST", `/admin/requests/${id}/approve`, { token: ada })).body.error).toBe("taken");
    expect((await send(omer)).body.error).toBe("taken");
  });

  it("withdraws, and limits how many wait at once", async () => {
    const omer = await member("omer", { can: false });
    const { id } = (await send(omer)).body.request;
    expect((await call("DELETE", `/games/requests/${id}`, { token: omer })).body).toEqual({ ok: true });
    expect((await call("GET", "/games/requests", { token: omer })).body.requests[0].state).toBe("withdrawn");
    for (const n of [1, 2, 3, 4, 5]) expect((await send(omer, `game-${n}`)).status).toBe(202);
    expect((await send(omer, "game-6")).body.error).toBe("too-many-waiting");
    // Another member can't withdraw Omer's.
    const dana = await member("dana", { can: false });
    const last = (await call("GET", "/games/requests", { token: omer })).body.requests[0].id;
    expect((await call("DELETE", `/games/requests/${last}`, { token: dana })).status).toBe(404);
  });
});

describe("admins and people", () => {
  it("lists everyone, with what they have and may do", async () => {
    const ada = await member("ada", { admin: true });
    const omer = await member("omer", { can: false });
    await call("PUT", "/events/ev1", { token: omer, body: { event: { id: "ev1", name: "x", stations: [] }, version: 0 } });
    await call("PUT", "/games/desert", { token: omer, body: game() });
    const users = (await call("GET", "/admin/users", { token: ada })).body.users;
    expect(users.find((u) => u.name === "omer")).toMatchObject({ role: "member", canPublish: false, blocked: false, events: 1, games: 0, waiting: 1 });
    expect(users.find((u) => u.name === "ada")).toMatchObject({ role: "admin" });
  });

  it("lets an admin allow publishing, make admins and block, and only an admin", async () => {
    const ada = await member("ada", { admin: true });
    const omer = await member("omer", { can: false });
    const id = (await call("GET", "/me", { token: omer })).body.user.id;
    expect((await call("GET", "/admin/users", { token: omer })).body.error).toBe("not-admin");
    expect((await call("PATCH", `/admin/users/${id}`, { token: omer, body: { canPublish: true } })).status).toBe(403);

    expect((await call("PATCH", `/admin/users/${id}`, { token: ada, body: { canPublish: true } })).body.user.canPublish).toBe(true);
    expect((await call("PUT", "/games/desert", { token: omer, body: game() })).status).toBe(200);
    expect((await call("PATCH", `/admin/users/${id}`, { token: ada, body: { admin: true } })).body.user.role).toBe("admin");
    await call("PATCH", `/admin/users/${id}`, { token: ada, body: { admin: false } });
    // Blocking signs them out everywhere.
    expect((await call("PATCH", `/admin/users/${id}`, { token: ada, body: { blocked: true } })).body.user.blocked).toBe(true);
    expect((await call("GET", "/me", { token: omer })).status).toBe(401);
  });

  it("won't let an admin block themselves or drop their own admin", async () => {
    const ada = await member("ada", { admin: true });
    const id = (await call("GET", "/me", { token: ada })).body.user.id;
    expect((await call("PATCH", `/admin/users/${id}`, { token: ada, body: { blocked: true } })).body.error).toBe("not-yourself");
    expect((await call("PATCH", `/admin/users/${id}`, { token: ada, body: { admin: false } })).body.error).toBe("not-yourself");
  });
});
