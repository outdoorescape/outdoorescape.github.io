import { describe, expect, it } from "vitest";
import { DEFAULT_MARKS, MAX_PIECES, huntOk, marksOf, planHunt } from "./taghunt.js";
import { tagHuntDefaults } from "./defaults.js";

describe("tag hunt", () => {
  it("makes a piece of each character, with its sign", () => {
    const plan = planHunt(tagHuntDefaults("en"));
    expect(huntOk(plan)).toBe(true);
    expect(plan.code).toBe("4721");
    expect(plan.pieces).toEqual([
      { k: 0, value: "4", mark: "🌲" },
      { k: 1, value: "7", mark: "🪨" },
      { k: 2, value: "2", mark: "💧" },
      { k: 3, value: "1", mark: "🚪" },
    ]);
  });
  it("fills missing signs from the defaults, never twice", () => {
    const plan = planHunt({ code: "ab c", marks: "🪨" });
    expect(plan.code).toBe("ABC");
    expect(plan.pieces.map((p) => p.mark)).toEqual(["🪨", "🌲", "💧"]);
  });
  it("keeps an emoji of several characters whole", () => {
    expect(marksOf(" 👩‍🚀  🏳️‍🌈 ")).toEqual(["👩‍🚀", "🏳️‍🌈"]);
  });
  it("says what's wrong", () => {
    expect(planHunt({ code: "", marks: "" }).problems[0].code).toBe("th-no-code");
    expect(planHunt({ code: "123456789", marks: "" }).problems.map((p) => p.code)).toContain("th-too-long");
    expect(planHunt({ code: "123456789", marks: "" }).pieces).toHaveLength(MAX_PIECES);
    expect(huntOk(planHunt({ code: "12", marks: "🌲 🌲" }))).toBe(false);
    expect(planHunt({ code: "12", marks: DEFAULT_MARKS.join(" ") }).problems).toEqual([{ level: "info", code: "th-extra-marks", n: 6 }]);
  });
});
