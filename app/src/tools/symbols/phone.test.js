import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { symbolsCard } from "./phone.js";

describe("symbols phone card", () => {
  it("shows the message's drawing, a box for each symbol, and the key", () => {
    const card = symbolsCard({ message: "Meet at the old well" }, "he");
    expect(card.d).toBe("ltr");
    expect(card.b).toEqual([
      { fig: "message" },
      { fill: "Message:", f: [4, 2, 3, 3, 4] },
      { h: "Key" },
      { fig: "legend" },
    ]);
  });

  it("counts only the symbols: digits and signs stay on the drawing", () => {
    const card = symbolsCard({ message: "Go 12 steps north!" }, "en");
    expect(card.b.find((b) => b.fill).f).toEqual([2, 5, 5]);
  });

  it("defaults as the tool does, with the title as a heading", () => {
    const card = symbolsCard({ title: "A secret" }, "en");
    expect(card.b[0]).toEqual({ h: "A secret" });
    expect(card.b.find((b) => b.fill).f).toEqual([3, 3, 2, 5, 3, 8, 4]);
  });

  it("reads right to left in Hebrew", () => {
    const card = symbolsCard({}, "he");
    expect(card.d).toBe("rtl");
    expect(card.b.find((b) => b.fill)).toEqual({ fill: "המסר:", f: [5, 4, 4, 7] });
    expect(card.b).toContainEqual({ h: "מפתח" });
  });

  it("never holds the message", () => {
    for (const message of ["Meet at the old well", "המפתח מתחת לסלע הפטרייה"]) {
      const json = JSON.stringify(symbolsCard({ message, shuffle: true }, "en"));
      for (const w of message.split(" ")) expect(json.toLowerCase()).not.toContain(w.toLowerCase());
    }
  });

  it("is null without a message", () => {
    expect(symbolsCard({ message: "" }, "en")).toBeNull();
    expect(symbolsCard({ message: "   " }, "he")).toBeNull();
  });

  it("the printed pages mark the drawings it names", () => {
    const vue = readFileSync(new URL("./SymbolsTool.vue", import.meta.url), "utf8");
    expect(vue).toContain('class="words" data-fig="message"');
    expect(vue).toContain('class="key" data-fig="legend"');
  });
});
