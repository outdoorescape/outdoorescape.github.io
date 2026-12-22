import { describe, expect, it } from "vitest";
import { clockText, loadJoin, markSent, saveJoin, unsent } from "./live.js";

describe("the phone in a run", () => {
  it("reports only what the server doesn't have yet", () => {
    const state = { times: { 0: { o: 10, s: 50 }, 1: { o: 50 } }, hints: { 0: 1, 1: 0 } };
    const first = unsent(state);
    expect(first).toEqual([{ i: 0, w: "o", at: 10 }, { i: 0, w: "s", at: 50 }, { i: 1, w: "o", at: 50 }, { i: 0, w: "h", h: 1 }]);
    const sent = markSent({}, first);
    expect(unsent(state, sent)).toEqual([]);
    state.times[1].s = 90;
    state.hints[1] = 2;
    expect(unsent(state, sent)).toEqual([{ i: 1, w: "s", at: 90 }, { i: 1, w: "h", h: 2 }]);
  });

  it("keeps what this phone joined as, per game", () => {
    const store = new Map();
    const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
    expect(loadJoin("g1", storage)).toBeNull();
    saveJoin("g1", { run: "r1", team: "t1", key: "k" }, storage);
    expect(loadJoin("g1", storage)).toEqual({ run: "r1", team: "t1", key: "k" });
    saveJoin("g1", null, storage);
    expect(loadJoin("g1", storage)).toBeNull();
  });

  it("writes times as a clock", () => {
    expect(clockText(65_000)).toBe("1:05");
    expect(clockText(3_909_000)).toBe("1:05:09");
  });
});
