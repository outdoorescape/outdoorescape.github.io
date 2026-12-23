// Runs: a live game an organiser starts and watches, and a long-lived one for anyone.
import { beforeEach, describe, expect, it } from "vitest";
import { handle } from "../src/app.js";
import { mergeProgress } from "../src/runs.js";
import { fakeD1, fakeR2 } from "./fakes.js";

const CLIENT = "client-123.apps.googleusercontent.com";
const NOW = Date.UTC(2026, 11, 22, 16);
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

let env, clock;
async function call(method, path, { token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const req = new Request(`https://api.test${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const res = await handle(req, env, { now: clock, google: { getKeys: async () => [jwk] } });
  return { status: res.status, body: await res.json() };
}
const person = async (sub) => (await call("POST", "/auth/google", { body: { credential: await idToken(sub) } })).body.token;
const later = (ms) => (clock += ms);
const MIN = 60_000;

beforeEach(async () => {
  clock = NOW;
  env = { DB: fakeD1(), FILES: fakeR2(), GOOGLE_CLIENT_ID: CLIENT, ALLOWED_ORIGINS: "" };
});

async function eventOf(token) {
  await call("PUT", "/events/ev1", { token, body: { event: { id: "ev1", name: "City walk", stations: [{ id: "a", type: "note" }, { id: "b", type: "note" }, { id: "c", type: "note" }] }, version: 0 } });
}

describe("a live run", () => {
  it("teams join by the game's id, report, and the organiser watches, opens a station, messages and ends it", async () => {
    const dana = await person("dana");
    await eventOf(dana);
    expect((await call("GET", "/play/game1")).body).toEqual({ run: null });

    const made = await call("POST", "/runs", { token: dana, body: { event: "ev1", game: "game1", kind: "live", title: "Saturday", stations: 3, codes: { 2: "40718", 1: "12" } } });
    expect(made.status).toBe(200);
    const id = made.body.run.id;
    expect(made.body.run.codes).toEqual([2]); // a code too short isn't one

    // The phone finds it by the game's id, without signing in, and never sees the codes.
    const found = (await call("GET", "/play/game1")).body.run;
    expect(found).toMatchObject({ id, kind: "live", title: "Saturday", state: "on", n: 3 });
    expect(JSON.stringify(found)).not.toContain("40718");

    expect((await call("POST", `/play/runs/${id}/join`, { body: { name: "" } })).status).toBe(400);
    const owls = (await call("POST", `/play/runs/${id}/join`, { body: { name: "Owls" } })).body;
    const owls2 = (await call("POST", `/play/runs/${id}/join`, { body: { name: "Owls" } })).body;
    expect(owls2.name).toBe("Owls (2)");

    later(5 * MIN);
    const status = await call("POST", `/play/runs/${id}/teams/${owls.team}`, { body: { key: owls.key, events: [{ i: 0, w: "o", at: NOW }, { i: 0, w: "s", at: NOW + 4 * MIN }, { i: 1, w: "o", at: NOW + 4 * MIN }] } });
    expect(status.body).toMatchObject({ run: { state: "on" }, opens: {} });
    // Another phone can't report for them.
    expect((await call("POST", `/play/runs/${id}/teams/${owls.team}`, { body: { key: owls2.key, events: [] } })).status).toBe(403);

    // The organiser opens station 3 for everyone, and says something.
    await call("PATCH", `/runs/${id}`, { token: dana, body: { open: 2, message: "Ten minutes left!" } });
    expect((await call("PATCH", `/runs/${id}`, { token: dana, body: { open: 0 } })).status).toBe(400);
    const poll = (await call("POST", `/play/runs/${id}/teams/${owls.team}`, { body: { key: owls.key, events: [] } })).body;
    expect(poll.opens).toEqual({ 2: "40718" });
    expect(poll.run.msg).toMatchObject({ text: "Ten minutes left!" });

    const seen = (await call("GET", `/runs/${id}`, { token: dana })).body;
    expect(seen.teams).toHaveLength(2);
    expect(seen.teams.find((t) => t.name === "Owls").progress).toEqual({ 0: { o: NOW, s: NOW + 4 * MIN }, 1: { o: NOW + 4 * MIN } });
    expect(seen.stations[0]).toMatchObject({ opened: 1, solved: 1 });

    // Someone else can't see or run it.
    const omer = await person("omer");
    expect((await call("GET", `/runs/${id}`, { token: omer })).status).toBe(403);
    expect((await call("POST", "/runs", { token: omer, body: { event: "ev1", game: "game1", kind: "live", stations: 3 } })).status).toBe(403);

    // Finished: the last station solved gives the team's time.
    later(10 * MIN);
    await call("POST", `/play/runs/${id}/teams/${owls.team}`, { body: { key: owls.key, events: [{ i: 1, w: "s", at: clock - MIN }, { i: 2, w: "s", at: clock }] } });
    const board = (await call("GET", `/play/runs/${id}/board`)).body;
    expect(board).toMatchObject({ started: 2, finished: 1, fastest: [{ name: "Owls", ms: 15 * MIN }] });

    await call("PATCH", `/runs/${id}`, { token: dana, body: { state: "over" } });
    expect((await call("GET", "/play/game1")).body.run).toBeNull();
    expect((await call("POST", `/play/runs/${id}/join`, { body: { name: "Late" } })).status).toBe(409);
    expect((await call("GET", "/runs?event=ev1", { token: dana })).body.runs[0]).toMatchObject({ id, state: "over", teams: 2, finished: 1 });
  });

  it("starting a new run of a game ends the one before", async () => {
    const dana = await person("dana");
    await eventOf(dana);
    const a = (await call("POST", "/runs", { token: dana, body: { event: "ev1", game: "game1", kind: "live", stations: 3 } })).body.run.id;
    const b = (await call("POST", "/runs", { token: dana, body: { event: "ev1", game: "game1", kind: "live", stations: 3 } })).body.run.id;
    expect((await call("GET", "/play/game1")).body.run.id).toBe(b);
    expect((await call("GET", `/runs/${a}`, { token: dana })).body.run.state).toBe("over");
  });
});

describe("a rehearsal", () => {
  it("is a live run of the try-out's id: it leaves the real game's run alone, and the list says which game", async () => {
    const dana = await person("dana");
    await eventOf(dana);
    const real = (await call("POST", "/runs", { token: dana, body: { event: "ev1", game: "game1", kind: "live", stations: 3 } })).body.run.id;
    const rehearsal = (await call("POST", "/runs", { token: dana, body: { event: "ev1", game: "try-game1", kind: "live", stations: 3, ends: NOW + 12 * 60 * MIN } })).body.run.id;
    expect((await call("GET", "/play/game1")).body.run.id).toBe(real);
    expect((await call("GET", "/play/try-game1")).body.run.id).toBe(rehearsal);
    const list = (await call("GET", "/runs?event=ev1", { token: dana })).body.runs;
    expect(list.map((r) => [r.game_id, r.state])).toEqual([
      ["try-game1", "on"],
      ["game1", "on"],
    ]);
  });
});

describe("a long-lived game", () => {
  it("anyone joins without a name, it counts them, takes problem reports, and closes on its end date", async () => {
    const dana = await person("dana");
    await eventOf(dana);
    const ends = NOW + 30 * 86400_000;
    const id = (await call("POST", "/runs", { token: dana, body: { event: "ev1", game: "game1", kind: "open", title: "Park trail", stations: 3, ends } })).body.run.id;

    const p1 = (await call("POST", `/play/runs/${id}/join`, { body: {} })).body;
    expect(p1.name).toBe("#1");
    later(20 * MIN);
    // A name for the fastest table, at the end.
    await call("POST", `/play/runs/${id}/teams/${p1.team}`, { body: { key: p1.key, name: "Noa", events: [0, 1, 2].flatMap((i) => [{ i, w: "o", at: NOW + i * MIN }, { i, w: "s", at: NOW + (i + 1) * 5 * MIN }]) } });
    await call("POST", `/play/runs/${id}/report`, { body: { team: p1.team, key: p1.key, i: 1, text: "The poster by the bench is gone" } });

    const seen = (await call("GET", `/runs/${id}`, { token: dana })).body;
    expect(seen.reports).toEqual([expect.objectContaining({ station: 1, text: "The poster by the bench is gone", team: "Noa", handled: 0 })]);
    expect(seen.stations.map((s) => s.solved)).toEqual([1, 1, 1]);
    const r = seen.reports[0].id;
    expect((await call("PATCH", `/runs/${id}`, { token: dana, body: { handled: r } })).body.reports[0].handled).toBe(1);

    expect((await call("GET", `/play/runs/${id}/board`)).body.fastest).toEqual([{ name: "Noa", ms: 15 * MIN }]);
    // Days later: not in today's table, still in the all-time one.
    later(3 * 86400_000);
    const board = (await call("GET", `/play/runs/${id}/board`)).body;
    expect(board.today).toEqual([]);
    expect(board.fastest).toHaveLength(1);

    // After its end date it's over by itself.
    later(30 * 86400_000);
    expect((await call("GET", "/play/game1")).body.run).toBeNull();
  });
});

describe("a long-lived game's activity", () => {
  it("counts how far people got and the days they came, for its organisers and admins only", async () => {
    const dana = await person("dana");
    const sam = await person("sam");
    const admin = await person("ada");
    await env.DB.prepare("UPDATE users SET role = 'admin' WHERE google_sub = 'ada'").run();
    await eventOf(dana);
    const id = (await call("POST", "/runs", { token: dana, body: { event: "ev1", game: "game1", kind: "open", title: "Park trail", stations: 3, ends: NOW + 30 * 86400_000 } })).body.run.id;
    const join = async () => (await call("POST", `/play/runs/${id}/join`, { body: {} })).body;
    const tell = (p, events) => call("POST", `/play/runs/${id}/teams/${p.team}`, { body: { key: p.key, events } });
    const a = await join(); // only looked
    const b = await join();
    later(10 * MIN);
    await tell(b, [{ i: 0, w: "o", at: NOW }, { i: 0, w: "s", at: NOW + 5 * MIN }, { i: 1, w: "o", at: NOW + 5 * MIN }]);
    later(86400_000); // the next day
    const c = await join();
    later(10 * MIN);
    await tell(c, [0, 1, 2].flatMap((i) => [{ i, w: "o", at: clock - 9 * MIN + i * MIN }, { i, w: "s", at: clock - 8 * MIN + i * MIN }]));

    const got = (await call("GET", `/runs/${id}/activity`, { token: dana })).body;
    expect(got.funnel).toEqual({ opened: 3, reached: [2, 2, 1], solved: [2, 1, 1], finished: 1 });
    expect(got.days).toHaveLength(60);
    expect(got.days.slice(-2).map((d) => [d.started, d.finished])).toEqual([
      [2, 0],
      [1, 1],
    ]);
    expect(got.lastSeen).toBe(clock);
    expect(a.name).toBe("#1");

    expect((await call("GET", `/runs/${id}/activity`, { token: sam })).status).toBe(403);
    expect((await call("GET", `/runs/${id}/activity`, { token: admin })).status).toBe(200);
    // An admin may look at the game, not act on it.
    expect((await call("GET", `/runs/${id}`, { token: admin })).status).toBe(200);
    expect((await call("PATCH", `/runs/${id}`, { token: admin, body: { state: "paused" } })).status).toBe(403);
    const listed = (await call("GET", "/admin/runs", { token: admin })).body.runs;
    expect(listed).toEqual([expect.objectContaining({ id, event_name: "City walk", teams: 3, finished: 1, last_seen: clock })]);
    expect((await call("GET", "/admin/runs", { token: dana })).status).toBe(403);
  });
});

describe("merging a phone's reports", () => {
  it("keeps the earliest time of each, never before joining or after now, and knows when it's done", () => {
    const opts = { joined: 1000, now: 5000, stations: 2 };
    let { progress, done } = mergeProgress({}, [{ i: 0, w: "o", at: 10 }, { i: 0, w: "s", at: 9999 }, { i: 7, w: "o", at: 2000 }, { i: 1, w: "h", h: 3 }], opts);
    expect(progress).toEqual({ 0: { o: 1000, s: 5000 }, 1: { h: 3 } });
    expect(done).toBeNull();
    ({ progress, done } = mergeProgress(progress, [{ i: 0, w: "s", at: 3000 }, { i: 1, w: "s", at: 4000 }], opts));
    expect(progress[0].s).toBe(3000);
    expect(progress[1]).toEqual({ h: 3, o: 4000, s: 4000 });
    expect(done).toBe(4000);
  });
});
