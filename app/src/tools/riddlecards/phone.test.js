import { describe, expect, it } from "vitest";
import { riddleCardsCard } from "./phone.js";

const cards = [
  { text: "Where water once ran, turn to the rising sun.", answer: "The dry stream bed", icon: "e" },
  { text: "Count twenty steps to the only tree that gives shade.", answer: "The acacia", icon: "🌳" },
  { text: "  ", answer: "skipped", icon: "" },
  { text: "At the trail's end, the box is waiting.", answer: "Cracked mudflat", icon: "" },
];

describe("riddle cards on the phone", () => {
  it("lays out each riddle with its number, title and symbol, a line between", () => {
    const card = riddleCardsCard({ cards, title: "Trail", numbers: true, icons: true }, "en");
    expect(card.d).toBe("ltr");
    expect(card.b.filter((b) => b.hr)).toHaveLength(2);
    expect(card.b.filter((b) => b.h).map((b) => b.h)).toEqual(["1/3 · Trail", "2/3 · Trail", "3/3 · Trail"]);
    expect(card.b).toContainEqual({ p: "→" });
    expect(card.b).toContainEqual({ p: "🌳" });
    expect(card.b).toContainEqual({ p: cards[0].text, b: 1 });
  });

  it("never carries the answers", () => {
    const json = JSON.stringify(riddleCardsCard({ cards }, "en"));
    for (const a of ["dry stream", "acacia", "Cracked", "skipped"]) expect(json).not.toContain(a);
  });

  it("reads Hebrew right to left, and leaves out numbers and symbols when untick", () => {
    const card = riddleCardsCard({ cards: [{ text: "ספרו עשרים צעדים עד העץ.", answer: "עץ השיטה", icon: "n" }], numbers: false, icons: false }, "en");
    expect(card.d).toBe("rtl");
    expect(card.b).toEqual([{ p: "ספרו עשרים צעדים עד העץ.", b: 1 }]);
    expect(JSON.stringify(card)).not.toContain("השיטה");
  });

  it("is null with no riddle", () => {
    expect(riddleCardsCard({ cards: [{ text: "", answer: "x" }] }, "he")).toBeNull();
    expect(riddleCardsCard({}, "he")).toBeNull();
  });
});
