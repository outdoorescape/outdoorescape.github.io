import { describe, expect, it } from "vitest";
import { releaseCodes, standings, stuckStations, teamStatus } from "./runs.js";

describe("runs in the studio", () => {
  it("sends the release codes of the stations that have them", () => {
    const event = { stations: [{}, { release: true, releaseCode: "40718" }, { release: true, arrive: true, releaseCode: "1" }] };
    expect(releaseCodes(event)).toEqual({ 1: "40718" });
  });

  it("knows where each team is, and orders them", () => {
    const n = 3;
    const now = 100_000;
    const a = { name: "A", joined: 0, progress: { 0: { o: 0, s: 10_000 }, 1: { o: 10_000 } } };
    const b = { name: "B", joined: 0, progress: { 0: { o: 0, s: 20_000 }, 1: { o: 20_000, s: 30_000 }, 2: { o: 30_000, s: 40_000 } }, done: 40_000 };
    const c = { name: "C", joined: 5_000, progress: { 0: { o: 5_000, s: 9_000 }, 1: { o: 9_000 } } };
    expect(teamStatus(a, n, now)).toEqual({ at: 1, since: 10_000, solved: 1, total: 100_000, done: false });
    expect(teamStatus(b, n, now)).toMatchObject({ at: 3, since: null, done: true, total: 40_000 });
    expect(standings([a, b, c], n, now).map((t) => t.name)).toEqual(["B", "C", "A"]);
  });

  it("points at a station people stopped solving", () => {
    expect(stuckStations([{ solved: 10 }, { solved: 9 }, { solved: 2 }, { solved: 2 }])).toEqual([false, false, true, false]);
  });
});
