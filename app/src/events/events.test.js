import { beforeAll, describe, expect, it } from "vitest";

// A stand-in for the browser's localStorage.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

let ev;
beforeAll(async () => {
  ev = await import("./events.js");
});

describe("events", () => {
  it("adds stations that start from the tool's own settings and picture", () => {
    store.set("outdoorescape.jigsaw.v1", '{"message":"hi"}');
    store.set("outdoorescape.jigsaw.image", "data:image/png;base64,AAA");
    const event = ev.createEvent("  Desert day ");
    expect(event.name).toBe("Desert day");
    const st = ev.addStation(event, "jigsaw");
    const key = ev.stationKey(event.id, st.id);
    expect(store.get(key)).toBe('{"message":"hi"}');
    expect(store.get(`${key}.image`)).toBe("data:image/png;base64,AAA");
    expect(ev.challengeOf(st).id).toBe("jigsaw");
  });

  it("reorders and removes stations, forgetting their settings", () => {
    const event = ev.createEvent("Two");
    const a = ev.addStation(event, "codes");
    const b = ev.addStation(event, "map");
    ev.moveStation(event, 1, -1);
    expect(event.stations.map((s) => s.id)).toEqual([b.id, a.id]);
    store.set(ev.stationKey(event.id, a.id), "{}");
    ev.removeStation(event, a.id);
    expect(event.stations).toHaveLength(1);
    expect(store.has(ev.stationKey(event.id, a.id))).toBe(false);
  });

  it("deletes an event with its stations' settings", () => {
    const event = ev.createEvent("Gone");
    const st = ev.addStation(event, "codes");
    store.set(ev.stationKey(event.id, st.id), "{}");
    ev.deleteEvent(event.id);
    expect(ev.findEvent(event.id)).toBe(null);
    expect(store.has(ev.stationKey(event.id, st.id))).toBe(false);
  });
});
