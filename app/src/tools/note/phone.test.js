import { describe, expect, it } from "vitest";
import { noteCard } from "./phone.js";

describe("message card on the phone", () => {
  it("gives the symbol, heading and paragraphs, stars dropped", () => {
    const card = noteCard(
      { icon: "🗺️", heading: "The map", text: "Go to the old well.\n\n**Then look north.**\nThe box waits under **the bench**.", message: "the old well" },
      "en",
    );
    expect(card).toEqual({
      d: "ltr",
      b: [
        { h: "The map" },
        { p: "🗺️" },
        { p: "Go to the old well." },
        { p: "Then look north.", b: 1 },
        { p: "The box waits under the bench." },
      ],
    });
  });

  it("falls back to the tool's default card, and reads Hebrew right to left", () => {
    const card = noteCard({}, "he");
    expect(card.d).toBe("rtl");
    expect(card.b[0].h).toBe("כל הכבוד!");
    expect(card.b[1].p).toBe("🏆");
    expect(JSON.stringify(card)).not.toContain("**");
  });

  it("adds nothing beyond what the card prints", () => {
    const card = noteCard({ heading: "Hi", text: "Welcome.", icon: "", message: "SECRET-PLACE" }, "en");
    expect(card.b).toEqual([{ h: "Hi" }, { p: "Welcome." }]);
  });

  it("is null when the card is empty", () => {
    expect(noteCard({ heading: "", text: "  " }, "en")).toBeNull();
  });
});

describe("message card in Spanish", () => {
  it("starts with the Spanish text, left to right", async () => {
    const { noteDefaults } = await import("./defaults.js");
    const card = noteCard({}, "es");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("¡Enhorabuena!");
    expect(noteDefaults("es").text).toMatch(/Habéis resuelto/);
  });
});
