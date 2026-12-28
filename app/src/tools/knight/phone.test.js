import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { knightCard } from "./phone.js";

const figs = (card) => card.b.filter((b) => b.fig).map((b) => b.fig);

describe("knight phone card", () => {
  it("explains the jumps in words, says where to start, then the board", () => {
    const card = knightCard({ message: "Under the rock" }, "en");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("The knight's path");
    expect(card.b[1].p).toContain("Jump like a chess knight");
    expect(card.b[2]).toEqual({ p: "Start on the square with the star ★", b: 1 });
    expect(figs(card)).toEqual(["board"]);
    expect(card.b.at(-1).fig).toBe("board");
  });

  it("shows the page's picture of the moves instead of the words", () => {
    const card = knightCard({ message: "OASIS", how: "picture" }, "en");
    expect(figs(card)).toEqual(["moves", "board"]);
    expect(card.b.some((b) => b.p?.includes("Jump like"))).toBe(false);
    // With a knight on the board, the picture says it all.
    const knight = knightCard({ message: "OASIS", how: "picture", start: "knight" }, "en");
    expect(knight.b.filter((b) => b.p)).toHaveLength(0);
  });

  it("names the start square, or nothing about jumps when players know", () => {
    const card = knightCard({ message: "OASIS", start: "coord", how: "none" }, "en");
    expect(figs(card)).toEqual(["board"]);
    expect(card.b[1].p).toMatch(/^Start on square [a-j]\d+$/);
    expect(knightCard({ message: "OASIS", instructions: false }, "en").b.some((b) => b.p?.includes("Jump"))).toBe(false);
  });

  it("reads right to left in Hebrew, with the Hebrew default message", () => {
    const card = knightCard({}, "he");
    expect(card.d).toBe("rtl");
    expect(card.b[0].h).toBe("מסלול הפרש");
  });

  it("has no boxes and never holds the message", () => {
    for (const [s, lang] of [[{ message: "OASIS" }, "en"], [{}, "he"], [{}, "en"]]) {
      const json = JSON.stringify(knightCard(s, lang));
      expect(json).not.toMatch(/OASIS|מתחת לסלע|Under the rock|"[qfg]":/);
    }
  });

  it("speaks Spanish left to right for the Spanish sample", () => {
    const card = knightCard({}, "es");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("El camino del caballo");
  });

  it("is null when the settings have errors", () => {
    expect(knightCard({ message: "" }, "en")).toBeNull();
    expect(knightCard({ message: "!!!" }, "en")).toBeNull();
    expect(knightCard({ message: "A".repeat(80) }, "en")).toBeNull();
  });

  it("references drawings the printed puzzle page marks", () => {
    const vue = readFileSync(new URL("./KnightTool.vue", import.meta.url), "utf8");
    expect(vue).toMatch(/<KnightMoves [^>]*data-fig="moves"/);
    expect(vue).toMatch(/<KnightBoard [^>]*:star="!coords"[^>]*data-fig="board"/);
    expect(vue).not.toMatch(/<KnightBoard [^>]*solution[^>]*data-fig/);
  });
});
