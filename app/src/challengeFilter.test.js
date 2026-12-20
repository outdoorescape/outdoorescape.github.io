import { describe, expect, it } from "vitest";
import { CHALLENGES } from "./challenges.js";
import { FILTERS, filterList, matches } from "./challengeFilter.js";

describe("challenge filters", () => {
  it("tags every challenge with a level, answers and what it needs", () => {
    for (const c of CHALLENGES) {
      expect(FILTERS.level).toContain(String(c.level));
      expect(c.gives.length).toBeGreaterThan(0);
      for (const g of c.gives) expect(FILTERS.gives).toContain(g);
      expect(FILTERS.prep).toContain(c.prep);
    }
  });

  it("filters by each, and treats 'scissors are fine' as including print-only", () => {
    const easy = { level: 1, gives: ["number"], prep: "print" };
    const cut = { level: 2, gives: ["word"], prep: "cut" };
    const extra = { level: 3, gives: ["place"], prep: "extra" };
    expect(filterList([easy, cut, extra], {})).toHaveLength(3);
    expect(filterList([easy, cut, extra], { level: "2" })).toEqual([cut]);
    expect(filterList([easy, cut, extra], { gives: "place" })).toEqual([extra]);
    expect(filterList([easy, cut, extra], { prep: "print" })).toEqual([easy]);
    expect(filterList([easy, cut, extra], { prep: "cut" })).toEqual([easy, cut]);
    expect(matches(easy, { level: "1", gives: "number", prep: "print" })).toBe(true);
  });
});
