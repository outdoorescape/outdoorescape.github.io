import { describe, expect, it } from "vitest";
import { handAngles, planClocks, splitHours, timeText } from "./clocks.js";

describe("clock code", () => {
  it("shows each digit as an hour, with twelve o'clock for 0", () => {
    const p = planClocks({ code: "407", level: "medium" });
    expect(p.problems).toEqual([]);
    expect(p.clocks.map((c) => c.hour)).toEqual([4, 12, 7]);
    expect(p.clocks.map((c) => c.text).join("")).toBe("407");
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

  it("reads hours as they are written, using 10, 11 and 12 where it can", () => {
    const seen = new Set();
    for (let seed = 1; seed <= 30; seed++) {
      const p = planClocks({ code: "41102", read: "asis", seed });
      expect(p.problems).toEqual([]);
      expect(p.clocks.map((c) => c.text).join("")).toBe("41102");
      for (const c of p.clocks) {
        expect(c.hour).toBeGreaterThanOrEqual(1);
        expect(c.hour).toBeLessThanOrEqual(12);
      }
      seen.add(p.clocks.map((c) => c.text).join(","));
    }
    // 4,11,0,2 would leave a lone 0, so 10 is the only way to read it.
    expect([...seen]).toEqual(["4,1,10,2"]);
    expect(splitHours("1112", () => 0)).toEqual(["11", "12"]);
    expect(splitHours("1112", () => 0.9)).toEqual(["1", "1", "1", "2"]);
    expect(planClocks({ code: "405", read: "asis" }).problems[0].code).toBe("ck-zero");
  });

  it("shows a whole code as one time", () => {
    const three = planClocks({ code: "632", read: "time" });
    expect(three.clocks).toHaveLength(1);
    expect(timeText(three.clocks[0])).toBe("6:32");
    const four = planClocks({ code: "0632", read: "time" });
    expect(timeText(four.clocks[0])).toBe("06:32");
    expect(timeText(planClocks({ code: "1245", read: "time" }).clocks[0])).toBe("12:45");
    expect(planClocks({ code: "1375", read: "time" }).problems[0].code).toBe("ck-time-bad");
    expect(planClocks({ code: "0032", read: "time" }).problems[0].code).toBe("ck-time-bad");
    expect(planClocks({ code: "12345", read: "time" }).problems[0].code).toBe("ck-time-length");
  });

  it("fits the code to the lock's digits", () => {
    expect(timeText(planClocks({ code: "632", read: "time", lock: 4 }).clocks[0])).toBe("06:32");
    expect(planClocks({ code: "632", read: "time", lock: 4 }).clocks[0].text).toBe("0632");
    expect(timeText(planClocks({ code: "0632", read: "time", lock: 3 }).clocks[0])).toBe("6:32");
    expect(planClocks({ code: "1245", read: "time", lock: 3 }).problems[0].code).toBe("ck-lock");
    expect(planClocks({ code: "407", lock: 4 }).problems[0]).toMatchObject({ code: "ck-lock", lock: 4, got: 3 });
    expect(planClocks({ code: "4071", lock: 4 }).problems).toEqual([]);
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
