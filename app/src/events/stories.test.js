import { describe, expect, it } from "vitest";
import { STORIES, storyIn, storyText } from "./stories.js";

describe("stories", () => {
  it("tells every story in four pictures, in Hebrew, English and Spanish", () => {
    for (const s of STORIES)
      for (const L of ["he", "en", "es"]) {
        expect(s[L].title).toBeTruthy();
        expect(s[L].panels).toHaveLength(4);
        expect(s[L].panels.every(([e, line]) => e && line)).toBe(true);
      }
  });

  it("gives a story in a language, and as one text for the phone", () => {
    expect(storyIn("dragon", "en").title).toBe("The little dragon");
    expect(storyText("parrot", "he")).toContain("התוכי");
    expect(storyIn("bunny", "es").title).toBe("El conejo travieso");
    expect(storyText("space", "es")).toContain("Descifrad");
    expect(storyIn("nope")).toBeNull();
    expect(storyText("")).toBe("");
  });
});
