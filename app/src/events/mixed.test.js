import { describe, expect, it } from "vitest";

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

describe("a mixed game's printing", () => {
  it("leaves out a phone station's players' pages, unless printed as a spare", async () => {
    const { stationKey } = await import("./events.js");
    const { onPhone, printsPuzzle } = await import("./mixed.js");
    const event = { id: "e1", stations: [{ id: "a", type: "clocks" }, { id: "b", type: "clocks" }, { id: "c", type: "grille" }] };
    store.set(stationKey("e1", "a"), JSON.stringify({ phone: true }));
    store.set(stationKey("e1", "c"), JSON.stringify({ phone: true })); // no phone version: paper
    expect(event.stations.map((st) => onPhone(event, st))).toEqual([true, false, false]);
    expect(event.stations.map((st) => printsPuzzle(event, st))).toEqual([false, true, true]);
    event.phonePages = true;
    expect(event.stations.map((st) => printsPuzzle(event, st))).toEqual([true, true, true]);
  });
});
