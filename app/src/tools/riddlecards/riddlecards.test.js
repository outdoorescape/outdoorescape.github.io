import { describe, expect, it } from "vitest";
import { iconOf, moveCard, planCards } from "./riddlecards.js";

describe("iconOf", () => {
  it("tells arrows from emoji", () => {
    expect(iconOf("e")).toEqual({ kind: "arrow", angle: 90 });
    expect(iconOf("nw")).toEqual({ kind: "arrow", angle: 315 });
    expect(iconOf("🌵")).toEqual({ kind: "emoji", char: "🌵" });
    expect(iconOf("")).toBeNull();
    expect(iconOf(undefined)).toBeNull();
  });
});

describe("planCards", () => {
  it("numbers the cards with a riddle, skipping empty ones", () => {
    const { cards, problems } = planCards([
      { text: "  where water once ran,\nturn east ", answer: "Dry wadi", icon: "e" },
      { text: "   ", answer: "x" },
      { text: "Under the lone acacia", icon: "🌳" },
    ]);
    expect(problems).toEqual([]);
    expect(cards.map((c) => c.label)).toEqual(["1/2", "2/2"]);
    expect(cards[0].text).toBe("where water once ran, turn east");
    expect(cards[0].icon).toEqual({ kind: "arrow", angle: 90 });
    expect(cards[1].answer).toBe("");
  });

  it("needs at least one riddle and warns about long ones", () => {
    expect(planCards([]).problems[0].code).toBe("rc-no-cards");
    expect(planCards(null).cards).toEqual([]);
    const { problems } = planCards([{ text: "a ".repeat(100) }]);
    expect(problems).toEqual([{ level: "warning", code: "rc-long", cards: "1" }]);
  });
});

describe("moveCard", () => {
  it("swaps neighbours and ignores moves past the ends", () => {
    expect(moveCard([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
    expect(moveCard([1, 2, 3], 2, -1)).toEqual([1, 3, 2]);
    expect(moveCard([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
  });
});
