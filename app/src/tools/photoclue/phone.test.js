import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { photoClueCard } from "./phone.js";

describe("photo clue phone card", () => {
  it("shows the question, the close-up from the page and its caption", () => {
    const card = photoClueCard({ question: "Where is this?", caption: "Go there.", location: "The old well" }, "he");
    expect(card).toEqual({ d: "ltr", b: [{ h: "Where is this?" }, { fig: "photo" }, { p: "Go there.", b: 1 }] });
  });

  it("falls back to the tool's default texts, right to left in Hebrew", () => {
    const card = photoClueCard({}, "he");
    expect(card.d).toBe("rtl");
    expect(card.b[0].h).toBe("איפה זה?");
    expect(card.b[2].p).toContain("מצאו");
    expect(photoClueCard({}, "en").d).toBe("ltr");
  });

  it("falls back to Spanish default texts, left to right, in Spanish", () => {
    const card = photoClueCard({}, "es");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("¿Dónde está esto?");
    expect(card.b[2].p).toContain("Encontrad");
  });

  it("leaves out the hint cards, an empty caption and the place's name", () => {
    const card = photoClueCard({ question: "איפה זה?", caption: "", location: "הבאר הישנה", hints: 3 }, "en");
    expect(card.b).toEqual([{ h: "איפה זה?" }, { fig: "photo" }]);
    expect(JSON.stringify(card)).not.toContain("הבאר");
  });

  it("marks only the detail card, not the hint cards or the key", () => {
    const vue = readFileSync(new URL("./PhotoClueTool.vue", import.meta.url), "utf8");
    expect(vue).toContain(`:data-fig="i === 0 ? 'photo' : undefined"`);
    expect(vue.match(/data-fig/g)).toHaveLength(1);
  });
});
