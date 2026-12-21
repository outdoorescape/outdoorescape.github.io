import { describe, expect, it } from "vitest";
import { STORIES, storyIn, storyText } from "./stories.js";

describe("stories", () => {
  it("tells every story in four pictures, in Hebrew and English", () => {
    for (const s of STORIES)
      for (const L of ["he", "en"]) {
        expect(s[L].title).toBeTruthy();
        expect(s[L].panels).toHaveLength(4);
        expect(s[L].panels.every(([e, line]) => e && line)).toBe(true);
      }
  });

  it("gives a story in a language, and as one text for the phone", () => {
    expect(storyIn("dragon", "en").title).toBe("The little dragon");
    expect(storyText("parrot", "he")).toContain("התוכי");
    expect(storyIn("nope")).toBeNull();
    expect(storyText("")).toBe("");
  });
});
