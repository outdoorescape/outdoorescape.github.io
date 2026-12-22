// The studio's saving to an account, against the server's own code running
// in memory (with stand-ins for its database and file storage).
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
const NOW = Date.now();
const pair = await crypto.subtle.generateKey(
  { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
  true,
  ["sign", "verify"],
);
const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1" };
const b64url = (x) => Buffer.from(x).toString("base64url");
async function idToken(sub) {
  const h = b64url(JSON.stringify({ alg: "RS256", kid: "k1" }));
  const p = b64url(JSON.stringify({ iss: "accounts.google.com", aud: CLIENT, exp: Math.floor(NOW / 1000) + 3600, sub, name: "Dana", email: "d@x.org" }));
  return `${h}.${p}.${b64url(new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, new TextEncoder().encode(`${h}.${p}`))))}`;
}

const env = { DB: fakeD1(), FILES: fakeR2(), GOOGLE_CLIENT_ID: CLIENT, ALLOWED_ORIGINS: "" };
let puts = 0;
const fetcher = async (url, init) => {
  if (init.method === "PUT") puts++;
  return handle(new Request(url, init), env, { google: { getKeys: async () => [jwk] } });
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Waits for something the background saving does, however slow the machine.
async function until(check, ms = 3000) {
  const end = Date.now() + ms;
  while (!check() && Date.now() < end) await sleep(10);
}

let ev, acc, sync, api;
beforeAll(async () => {
  api = await import("./api.js");
  api.configure({ server: "https://api.test", fetcher });
  ev = await import("../events/events.js");
  acc = await import("./account.js");
  sync = await import("./sync.js");
});
// "Another computer": the same account, talking to the server directly.
const elsewhere = (path, opts = {}) => api.api(path, { token: acc.account.token, ...opts });

describe("events in the account", () => {
  it("saves what is on this computer, then each change a moment later, and only then", async () => {
    const a = ev.findEvent(ev.createEvent("Desert").id);
    ev.addStation(a, "note");
    await acc.signInWith(await idToken("g-1"));
    expect(acc.account.user.name).toBe("Dana");
    expect(sync.localOnly()).toHaveLength(1);
    expect(await sync.saveAllHere()).toBe(1);
    expect(sync.localOnly()).toHaveLength(0);
    expect(a.server).toMatchObject({ version: 1 });
    const saved = await elsewhere(`/events/${a.id}`);
    expect(saved.event.name).toBe("Desert");
    expect(saved.event.server).toBeUndefined();

    sync.startSync({ delay: 20 });
    await sleep(60);
    puts = 0;
    a.name = "Desert night";
    await nextTick();
    await until(() => puts > 0 && !sync.unsaved(a));
    expect(puts).toBe(1);
    expect((await elsewhere(`/events/${a.id}`)).event.name).toBe("Desert night");
    // Saving doesn't count as a change: nothing more is sent.
    await sleep(80);
    expect(puts).toBe(1);
    expect(sync.unsaved(a)).toBe(false);
  });

  it("stops at a change made elsewhere, and lets the person choose", async () => {
    const a = ev.events.find((e) => e.name === "Desert night");
    const { version } = await elsewhere(`/events/${a.id}`);
    const theirs = (await elsewhere(`/events/${a.id}`)).event;
    await elsewhere(`/events/${a.id}`, { method: "PUT", body: { event: { ...theirs, name: "From the laptop" }, version } });
    a.name = "From here";
    await nextTick();
    await until(() => sync.conflicts().length > 0);
    expect(sync.conflicts()).toEqual([a]);
    // Taking the account's copy.
    await sync.bringHere(a.id);
    const now = ev.findEvent(a.id);
    expect(now.name).toBe("From the laptop");
    expect(sync.conflicts()).toEqual([]);
    expect(sync.unsaved(now)).toBe(false);
    // Or keeping this one, over it.
    // Changed elsewhere first, then here: the other way round, a slow machine
    // could save "Mine" before the other change arrives, and no clash happens.
    await elsewhere(`/events/${a.id}`, { method: "PUT", body: { event: { ...theirs, name: "Theirs again" }, version: now.server.version } });
    now.name = "Mine";
    await nextTick();
    await until(() => sync.conflicts().length > 0);
    expect(sync.conflicts()).toHaveLength(1);
    expect(await sync.saveEvent(now, { force: true })).toBe(true);
    expect((await elsewhere(`/events/${a.id}`)).event.name).toBe("Mine");
    expect(sync.conflicts()).toEqual([]);
  });

  it("brings events from the account that aren't here, and deletes from both", async () => {
    await elsewhere("/events/fromlaptop", { method: "PUT", body: { event: { id: "fromlaptop", name: "Laptop game", stations: [{ id: "s1", type: "note", settings: { heading: "Hi" }, image: null }] }, version: 0 } });
    await sync.refresh();
    expect(sync.missingHere().map((r) => r.id)).toEqual(["fromlaptop"]);
    expect(await sync.bringAllHere()).toBe(1);
    const got = ev.findEvent("fromlaptop");
    expect(got.name).toBe("Laptop game");
    // The station's settings came along.
    expect(JSON.parse(localStorage.getItem(ev.stationKey("fromlaptop", "s1")))).toEqual({ heading: "Hi" });
    await sync.deleteFromAccount(got);
    expect((await elsewhere("/events")).events.map((e) => e.id)).not.toContain("fromlaptop");
  });

  it("keeps a station's photo on the server apart, and brings it back", async () => {
    const a = ev.findEvent(ev.createEvent("Map game").id);
    ev.addStation(a, "map");
    const key = ev.stationKey(a.id, a.stations[0].id);
    // A JPEG's first bytes, and enough of it to be a photo.
    const jpeg = btoa(String.fromCharCode(0xff, 0xd8, 0xff, 0xe0) + "x".repeat(30000));
    localStorage.setItem(`${key}.image`, `data:image/jpeg;base64,${jpeg}`);
    ev.touch(a);
    expect(await sync.saveEvent(a)).toBe(true);
    const saved = (await elsewhere(`/events/${a.id}`)).event;
    expect(saved.stations[0].image).toBeNull();
    const { id } = saved.stations[0].photo;
    expect(id).toMatch(/^[0-9a-f]{40}$/);
    expect(env.FILES.files.has(`photos/${id}`)).toBe(true);
    expect(JSON.stringify(saved)).not.toContain(jpeg.slice(0, 200));

    // Another computer: no copy of its own, so it comes from the server.
    localStorage.removeItem(`${key}.image`);
    await sync.bringHere(a.id);
    expect(localStorage.getItem(`${key}.image`)).toBe(`data:image/jpeg;base64,${jpeg}`);

    // Its month gone by on the server: this computer's own copy stays.
    env.FILES.delete(`photos/${id}`);
    await sync.bringHere(a.id);
    expect(localStorage.getItem(`${key}.image`)).toBe(`data:image/jpeg;base64,${jpeg}`);
    expect(sync.sync.photosGone).toBe(0);
    // …and without one, it's counted as gone.
    localStorage.removeItem(`${key}.image`);
    await sync.bringHere(a.id);
    expect(localStorage.getItem(`${key}.image`)).toBeNull();
    expect(sync.sync.photosGone).toBe(1);
  });

  it("forgets a session the server no longer knows", async () => {
    await elsewhere("/auth/signout", { method: "POST" });
    await sync.refresh();
    expect(acc.account.user).toBeNull();
  });
});
