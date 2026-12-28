import { describe, expect, it } from "vitest";
import { clock, decodeReport, duration, encodeReport, makeReport, summarize } from "./report.js";

const t0 = Date.parse("2026-12-20T16:00:00Z");
const state = {
  meta: { id: "abc123", t: "אחר צהריים בפארק", n: 3 },
  times: { 0: { o: t0, s: t0 + 125000 }, 1: { o: t0 + 125000, s: t0 + 425000 }, 2: { o: t0 + 425000 } },
  hints: { 1: 2 },
  tries: { 1: 3, 2: 1 },
};

describe("playtest reports", () => {
  it("counts each station's time, hints and wrong answers", () => {
    const r = makeReport(state, t0 + 500000);
    expect(r.s).toEqual([[125, 0, 0], [300, 2, 3], [null, 0, 1]]);
    expect(r.total).toBe(425);
    expect(r.g).toBe("abc123");
  });

  it("counts from joining a run, as the organisers' table does", () => {
    const r = makeReport({ ...state, from: t0 + 60000 }, t0 + 500000);
    expect(r.s[0][0]).toBe(65);
    expect(r.total).toBe(365);
    // Joined before the first station opened: nothing changes.
    expect(makeReport({ ...state, from: t0 - 5000 }, t0 + 500000).total).toBe(425);
  });

  it("travels in a link and comes back the same, Hebrew title and all", () => {
    const r = makeReport(state, t0);
    const text = encodeReport(r);
    expect(text).toMatch(/^[\w-]+$/);
    expect(decodeReport(text)).toEqual(r);
  });

  it("refuses what isn't a report, and cleans odd numbers", () => {
    expect(decodeReport("nonsense!")).toBeNull();
    expect(decodeReport(encodeReport({ v: 1, g: "a b<script>", s: [] }))).toBeNull();
    const odd = decodeReport(encodeReport({ v: 1, g: "x", s: [[-5, "2", 1.5], "no"], total: 1e12, t: 5 }));
    expect(odd.s).toEqual([[null, 0, 0], [null, 0, 0]]);
    expect(odd.total).toBeNull();
    expect(odd.t).toBe("");
  });

  it("sums up several playtests station by station", () => {
    const a = { total: 600, s: [[100, 0, 0], [400, 2, 3]] };
    const b = { total: 800, s: [[200, 1, 0], [500, 0, 1]] };
    const c = { total: 700, s: [[150, 0, 0], [null, 0, 0]] };
    const sum = summarize([a, b, c], 2);
    expect(sum.count).toBe(3);
    expect(sum.total).toBe(700);
    expect(sum.stations[0]).toEqual({ time: 150, hints: 0.3, wrong: 0 });
    expect(sum.stations[1].time).toBe(450);
    expect(sum.slowest).toBe(1);
    expect(summarize([], 2).slowest).toBe(-1);
  });

  it("marks a station much slower than the others", () => {
    const one = { total: 2000, s: [[200, 0, 0], [240, 0, 0], [900, 3, 4], [180, 0, 0]] };
    expect(summarize([one], 4).tooSlow).toEqual([2]);
    // Short games: a station of a minute and a half is never too slow.
    expect(summarize([{ total: 200, s: [[20, 0, 0], [30, 0, 0], [90, 0, 0]] }], 3).tooSlow).toEqual([]);
  });

  it("says how long in words", () => {
    expect(duration(80 * 60, "he")).toBe("כשעה ו־20 דקות");
    expect(duration(90 * 60, "he")).toBe("כשעה וחצי");
    expect(duration(121 * 60, "he")).toBe("כשעתיים");
    expect(duration(40 * 60, "he")).toBe("כ־40 דקות");
    expect(duration(3 * 3600 + 15 * 60, "he")).toBe("כ־3 שעות ורבע");
    expect(duration(80 * 60, "en")).toBe("about 1 h 20 min");
    expect(duration(60, "en")).toBe("about 5 min");
    expect(duration(80 * 60, "es")).toBe("aprox. 1 h 20 min");
    expect(duration(120 * 60, "es")).toBe("aprox. 2 h");
    expect(duration(20 * 60, "es")).toBe("unos 20 min");
  });

  it("shows times as a clock", () => {
    expect(clock(75)).toBe("1:15");
    expect(clock(3725)).toBe("1:02:05");
    expect(clock(null)).toBe("–");
  });
});
