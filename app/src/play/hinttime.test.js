import { describe, expect, it } from "vitest";
import { hintRule, hintsDue, nextHintIn } from "./hinttime.js";

const MIN = 60000;

describe("hints by time", () => {
  it("has no rule when hints are asked for freely", () => {
    expect(hintRule({})).toBeUndefined();
    expect(hintRule({ hintMode: "ask", hintMinutes: 3 })).toBeUndefined();
  });
  it("keeps the minutes in range", () => {
    expect(hintRule({ hintMode: "wait", hintMinutes: 4 })).toEqual({ m: 4 });
    expect(hintRule({ hintMode: "auto", hintMinutes: 0 })).toEqual({ m: 5, a: 1 });
    expect(hintRule({ hintMode: "wait", hintMinutes: 500 })).toEqual({ m: 60 });
  });
  it("makes one hint due every few minutes, up to the last", () => {
    const rule = { m: 5 };
    expect(hintsDue(rule, 0 + 1, 1 + 4 * MIN, 3)).toBe(0);
    expect(hintsDue(rule, 1, 1 + 5 * MIN, 3)).toBe(1);
    expect(hintsDue(rule, 1, 1 + 12 * MIN, 3)).toBe(2);
    expect(hintsDue(rule, 1, 1 + 60 * MIN, 3)).toBe(3);
  });
  it("holds nothing back without a rule or an opening time", () => {
    expect(hintsDue(undefined, 1, 2, 3)).toBe(3);
    expect(hintsDue({ m: 5 }, undefined, 2, 3)).toBe(3);
  });
  it("says how long until the next hint", () => {
    const rule = { m: 5 };
    expect(nextHintIn(rule, 1, 1 + 2 * MIN, 0, 2)).toBe(3);
    expect(nextHintIn(rule, 1, 1 + 9.5 * MIN, 1, 2)).toBe(1);
    expect(nextHintIn(rule, 1, 1, 2, 2)).toBeNull();
  });
});
