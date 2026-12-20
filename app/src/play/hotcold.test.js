import { describe, expect, it } from "vitest";
import { heat, reading, trend } from "./hotcold.js";

describe("hot and cold", () => {
  it("turns metres into a temperature", () => {
    expect([10, 30, 80, 200, 500, 2000].map((m) => heat(m, 25))).toEqual(["here", "boiling", "hot", "warm", "cool", "cold"]);
    expect(heat(90, 60)).toBe("boiling");
  });
  it("says warmer or colder only for real steps", () => {
    expect(trend(100, 90)).toBe("warmer");
    expect(trend(100, 112)).toBe("colder");
    expect(trend(100, 98)).toBe("");
    expect(trend(null, 50)).toBe("");
  });
  it("reads a position against the place", () => {
    const hc = { la: 29.7869, lo: 34.9884, r: 25 };
    expect(reading({ lat: 29.7869, lon: 34.9884 }, hc).heat).toBe("here");
    expect(reading({ lat: 29.7875, lon: 34.9884 }, hc).heat).toBe("hot"); // about 67 m north
    expect(reading({ lat: 29.7879, lon: 34.9884 }, hc).heat).toBe("warm"); // about 111 m
  });
});
