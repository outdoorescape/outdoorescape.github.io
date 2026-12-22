// Working on someone else's event: the studio's side, against the server's
// own code in memory. "Dana" (the owner) talks to the server directly; this
// studio is signed in as Omer.
import { beforeAll, describe, expect, it } from "vitest";
import { nextTick } from "vue";
import { handle } from "../../../server/src/app.js";
import { fakeD1, fakeR2 } from "../../../server/test/fakes.js";

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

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
  const p = b64url(JSON.stringify({ iss: "accounts.google.com", aud: CLIENT, exp: Math.floor(Date.now() / 1000) + 3600, sub, name: sub, email: `${sub}@x.org` }));
  return `${h}.${p}.${b64url(new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, new TextEncoder().encode(`${h}.${p}`))))}`;
}

const env = { DB: fakeD1(), FILES: fakeR2(), GOOGLE_CLIENT_ID: CLIENT, ALLOWED_ORIGINS: "" };
const fetcher = (url, init) => handle(new Request(url, init), env, { google: { getKeys: async () => [jwk] } });

let api, acc, sync, ev, org, dana;
beforeAll(async () => {
  api = await import("./api.js");
  api.configure({ server: "https://api.test", fetcher });
  acc = await import("./account.js");
  sync = await import("./sync.js");
  ev = await import("../events/events.js");
  org = await import("./organisers.js");
  dana = (await api.api("/auth/google", { method: "POST", body: { credential: await idToken("dana") } })).token;
});
const asDana = (path, opts = {}) => api.api(path, { token: dana, ...opts });
const bundle = (name) => ({ id: "shared1", name, stations: [{ id: "s1", type: "note", settings: {}, image: null }] });

describe("co-organising from the studio", () => {
  it("sees the invite, joins, and gets the event", async () => {
    await asDana("/events/shared1", { method: "PUT", body: { event: bundle("Desert"), version: 0 } });
    await asDana("/events/shared1/organisers", { method: "POST", body: { email: "omer@x.org" } });
    await acc.signInWith(await idToken("omer"));
    await sync.refresh();
    expect(acc.account.user.news.invites).toBe(1);
    expect(org.newsCount(acc.account.user)).toBe(1);

    const [inv] = await org.listInvites();
    expect(inv).toMatchObject({ event: "shared1", name: "Desert", from: { name: "dana" } });
    await org.answerInvite("shared1", true);
    await sync.bringHere("shared1");
    await sync.refresh();
    expect(ev.findEvent("shared1").name).toBe("Desert");
    expect(sync.sync.remote).toEqual([expect.objectContaining({ id: "shared1", role: "organiser" })]);
    expect(acc.account.user.news.invites).toBe(0);
  });

  it("takes the owner's newer copy when nothing changed here, and saves changes back", async () => {
    const { version } = await asDana("/events/shared1");
    await asDana("/events/shared1", { method: "PUT", body: { event: bundle("Desert by night"), version } });
    await sync.refresh();
    const here = ev.findEvent("shared1");
    expect(here.name).toBe("Desert by night");
    expect(sync.unsaved(here)).toBe(false);

    here.name = "Desert, Omer's edit";
    await nextTick();
    expect(await sync.saveEvent(here)).toBe(true);
    expect((await asDana("/events/shared1")).event.name).toBe("Desert, Omer's edit");
  });

  it("stops saving an event once the owner takes them off it", async () => {
    await asDana("/events/shared1/organisers/omer%40x.org", { method: "DELETE" });
    await sync.refresh();
    const here = ev.findEvent("shared1");
    expect(here.server).toBeNull();
    expect(sync.unsaved(here)).toBe(false);
  });
});
