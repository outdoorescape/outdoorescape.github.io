import { describe, expect, it } from "vitest";
import { deletePhrase, phraseMatches } from "./phrase.js";

describe("delete phrase", () => {
  it("is three different words joined by hyphens", () => {
    for (const lang of ["he", "en", "xx"]) {
      const words = deletePhrase(lang).split("-");
      expect(words).toHaveLength(3);
      expect(new Set(words).size).toBe(3);
    }
  });
  it("accepts only the same phrase", () => {
    expect(phraseMatches("  Desert-Lock-Star ", "desert-lock-star")).toBe(true);
    expect(phraseMatches("desert lock star", "desert-lock-star")).toBe(false);
    expect(phraseMatches("", "desert-lock-star")).toBe(false);
  });
});
