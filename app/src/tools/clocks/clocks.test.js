import { describe, expect, it } from "vitest";
import { handAngles, planClocks } from "./clocks.js";

describe("clock code", () => {
  it("shows each digit as an hour, with ten o'clock for 0", () => {
    const p = planClocks({ code: "407", level: "medium" });
    expect(p.problems).toEqual([]);
    expect(p.clocks.map((c) => c.hour)).toEqual([4, 10, 7]);
    expect(p.clocks.every((c) => c.minute === 0)).toBe(true);
  });

  it("has only the hour hand when easy, and minutes past when hard", () => {
    expect(planClocks({ code: "12", level: "easy" }).clocks[0].minute).toBe(null);
    for (const seed of [1, 2, 3, 4, 5]) {
      for (const c of planClocks({ code: "123456789", level: "hard", seed }).clocks) {
        expect(c.minute).toBeGreaterThanOrEqual(5);
        expect(c.minute).toBeLessThanOrEqual(50);
        // The hour hand stays before the next number.
        expect(handAngles(c.hour, c.minute).hour).toBeLessThan(((c.hour % 12) + 1) * 30 - 4);
      }
    }
  });

  it("points the hands the right way", () => {
    expect(handAngles(3, 0)).toEqual({ hour: 90, minute: 0 });
    expect(handAngles(9, 30)).toEqual({ hour: 285, minute: 180 });
  });

  it("asks for digits only", () => {
    expect(planClocks({ code: "" }).problems[0].code).toBe("ck-empty");
    expect(planClocks({ code: "12a" }).problems[0].code).toBe("ck-digits");
    expect(planClocks({ code: "123456789" }).problems[0].code).toBe("ck-long");
  });
});
