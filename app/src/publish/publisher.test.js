// Publishing from the studio through the server: the studio's calls, the
// server's own code in memory, and a stand-in for GitHub.
import { beforeAll, describe, expect, it } from "vitest";
import { handle } from "../../../server/src/app.js";
import { fakeD1, fakeGithub, fakeR2 } from "../../../server/test/fakes.js";

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
globalThis.sessionStorage ||= { getItem: () => null, setItem() {}, removeItem() {} };

const CLIENT = "client-1";
const pair = await crypto.subtle.generateKey(
  { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
  true,
  ["sign", "verify"],
);
const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1" };
const b64url = (x) => Buffer.from(x).toString("base64url");
async function idToken(sub) {
  const h = b64url(JSON.stringify({ alg: "RS256", kid: "k1" }));
  const p = b64url(JSON.stringify({ iss: "accounts.google.com", aud: CLIENT, exp: Math.floor(Date.now() / 1000) + 3600, sub, name: "Dana" }));
  return `${h}.${p}.${b64url(new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, new TextEncoder().encode(`${h}.${p}`))))}`;
}

const gh = fakeGithub();
const env = { DB: fakeD1(), FILES: fakeR2(), GOOGLE_CLIENT_ID: CLIENT, ALLOWED_ORIGINS: "", GITHUB_TOKEN: "gh-secret" };
const fetcher = (url, init) => handle(new Request(url, init), env, { google: { getKeys: async () => [jwk] }, github: { fetch: gh.fetch } });

let pub, acc;
beforeAll(async () => {
  (await import("../account/api.js")).configure({ server: "https://api.test", fetcher });
  acc = await import("../account/account.js");
  pub = await import("./publisher.js");
});

describe("publishing through the account", () => {
  it("uses the server once the account may publish, with no token in the browser", async () => {
    await acc.signInWith(await idToken("g-1"));
    // Signed in, not yet allowed: through the server, for approval.
    expect(pub.publisher.value).toBe(pub.VIA_SERVER);
    expect(pub.needsApproval.value).toBe(true);
    const sent = await pub.publishFiles(pub.publisher.value, "first", [{ name: "game.json", text: "{}" }], { title: "First" }, { event: "ev0" });
    expect(sent.waiting).toMatchObject({ slug: "first", state: "waiting" });
    expect(gh.files.size).toBe(0);
    env.DB.raw.prepare("UPDATE users SET can_publish = 1").run();
    acc.updateUser((await (await import("../account/api.js")).api("/me", { token: acc.account.token })).user);
    expect(pub.publisher.value).toBe(pub.VIA_SERVER);
    expect(pub.needsApproval.value).toBe(false);

    const { changed } = await pub.publishFiles(pub.publisher.value, "desert", [{ name: "game.json", text: "{}" }, { name: "index.html", text: "<h1>Desert</h1>" }], { title: "Desert" }, { event: "ev1" });
    expect(changed).toEqual(["game.json", "index.html", "games.json"]);
    expect(gh.text("desert/index.html")).toBe("<h1>Desert</h1>");
    await pub.unpublish(pub.publisher.value, "desert", ["game.json", "index.html"]);
    expect(gh.text("desert/index.html")).toBeNull();
  });

  it("names what went wrong, in the studio's words", async () => {
    delete env.GITHUB_TOKEN;
    await expect(pub.publishFiles(pub.VIA_SERVER, "desert", [{ name: "game.json", text: "{}" }], {})).rejects.toMatchObject({ code: "no-publishing" });
    env.GITHUB_TOKEN = "wrong";
    await expect(pub.publishFiles(pub.VIA_SERVER, "desert", [{ name: "game.json", text: "{}" }], {})).rejects.toMatchObject({ code: "server-github" });
  });
});

describe("games sent for approval", () => {
  it("marks the event published once an admin approves, as of when it was sent", async () => {
    const ev = await import("../events/events.js");
    const reqs = await import("./requests.js");
    const event = ev.findEvent(ev.createEvent("Forest").id);
    env.DB.raw.prepare("UPDATE users SET can_publish = 0").run();
    acc.updateUser({ ...acc.account.user, canPublish: false });
    env.GITHUB_TOKEN = "gh-secret";
    const { waiting } = await pub.publishFiles(pub.publisher.value, "forest", [{ name: "game.json", text: "{}" }], { title: "Forest" }, { event: event.id });
    reqs.requestSent(waiting);
    expect(reqs.requestFor(event.id).state).toBe("waiting");
    expect(event.publish?.slug).toBeFalsy();

    // An admin approves it (straight on the server here).
    env.DB.raw.prepare("UPDATE users SET role = 'admin'").run();
    await pub.server(`/admin/requests/${waiting.id}/approve`, { method: "POST" });
    await reqs.loadRequests();
    expect(reqs.requestFor(event.id).state).toBe("approved");
    expect(event.publish).toEqual({ slug: "forest", at: waiting.created });
    expect(gh.text("forest/game.json")).toBe("{}");
  });
});
