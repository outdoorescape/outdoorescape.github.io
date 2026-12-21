import { describe, expect, it } from "vitest";
import { planCount } from "./count.js";

const counted = (things) => things.reduce((m, t) => ((m[t.emoji] = (m[t.emoji] || 0) + 1), m), {});

describe("planCount", () => {
  it("puts as many of each thing in its box as its digit", () => {
    const plan = planCount({ code: "374", level: "easy", seed: 2 });
    expect(plan.problems).toEqual([]);
    expect(plan.items.map((it) => it.count)).toEqual([3, 7, 4]);
    expect(new Set(plan.items.map((it) => it.emoji)).size).toBe(3);
    plan.boxes.forEach((box, k) => {
      expect(box).toHaveLength(plan.items[k].count);
      expect(box.every((t) => t.emoji === plan.items[k].emoji)).toBe(true);
      expect(new Set(box.map((t) => `${t.x.toFixed(3)},${t.y.toFixed(3)}`)).size).toBe(box.length);
    });
  });

  it("mixes everything in one picture, and adds things not to count when hard", () => {
    const medium = planCount({ code: "952", level: "medium", set: "animals", seed: 1 });
    const m = counted(medium.scene);
    medium.items.forEach((it) => expect(m[it.emoji]).toBe(it.count));
    expect(Object.keys(m)).toHaveLength(3);
    expect(medium.cols * medium.rows).toBeGreaterThanOrEqual(medium.scene.length);
    const hard = planCount({ code: "952", level: "hard", set: "animals", seed: 1 });
    const h = counted(hard.scene);
    hard.items.forEach((it) => expect(h[it.emoji]).toBe(it.count));
    expect(Object.keys(h).length).toBeGreaterThan(3);
    expect(hard.scene.every((t) => t.x > 0 && t.x < 1 && t.y > 0 && t.y < 1)).toBe(true);
  });

  it("asks for digits from 1 to 9", () => {
    expect(planCount({ code: "" }).problems[0].code).toBe("cn-no-code");
    expect(planCount({ code: "12a" }).problems[0].code).toBe("cn-not-digits");
    expect(planCount({ code: "105" }).problems[0].code).toBe("cn-zero");
    expect(planCount({ code: "1234567" }).problems[0].code).toBe("cn-too-long");
  });
});
