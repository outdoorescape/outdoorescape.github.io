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
    expect((await call("PUT", "/games/desert", { token: no, body: game() })).body.error).toBe("may-not-publish");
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
