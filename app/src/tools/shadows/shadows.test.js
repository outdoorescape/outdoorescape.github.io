import { describe, expect, it } from "vitest";
import { LEVELS, planShadows } from "./shadows.js";

describe("planShadows", () => {
  it("offers the answer among pictures from the same setting, never first", () => {
    for (let seed = 1; seed < 40; seed++) {
      const plan = planShadows({ answer: "shoe", where: "home", level: "medium", seed });
      expect(plan.choices).toHaveLength(LEVELS.medium.count);
      expect(plan.choices.filter((p) => p.id === "shoe")).toHaveLength(1);
      expect(plan.choices[0].id).not.toBe("shoe");
      expect(plan.choices.every((p) => p.where === "home")).toBe(true);
      expect(new Set(plan.choices.map((p) => p.id)).size).toBe(plan.choices.length);
    }
  });

  it("turns the shadow round only when hard", () => {
    expect(planShadows({ answer: "tree", where: "park", level: "easy" }).mirror).toBe(false);
    const hard = planShadows({ answer: "tree", where: "park", level: "hard" });
    expect(hard.mirror).toBe(true);
    expect(hard.choices).toHaveLength(6);
  });

  it("is the same for the same seed", () => {
    const a = planShadows({ answer: "bed", seed: 5 });
    const b = planShadows({ answer: "bed", seed: 5 });
    expect(a.choices.map((p) => p.id)).toEqual(b.choices.map((p) => p.id));
  });

  it("asks for a picture", () => {
    expect(planShadows({ answer: "" }).problems[0].code).toBe("sh-no-answer");
  });
});
