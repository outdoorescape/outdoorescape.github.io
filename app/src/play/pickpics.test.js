import { describe, expect, it } from "vitest";
import { pictureChoices } from "./pickpics.js";

describe("pictureChoices", () => {
  it("offers the answer's picture among others from the same setting, the same each time", () => {
    const st = { id: "s1", type: "shadows" };
    const a = pictureChoices(st, { answer: "shoe" }, "he");
    expect(a.name).toBe("נעל");
    expect(a.choices).toHaveLength(6);
    expect(a.choices.filter((c) => c.n === "נעל")).toHaveLength(1);
    expect(a.choices[0].n).not.toBe("נעל");
    expect(new Set(a.choices.map((c) => c.e)).size).toBe(6);
    expect(pictureChoices(st, { answer: "shoe" }, "he")).toEqual(a);
  });

  it("names the pictures in Spanish for a Spanish game", () => {
    const a = pictureChoices({ id: "s1", type: "shadows" }, { answer: "sofa" }, "es");
    expect(a.name).toBe("sofá");
    expect(a.choices.map((c) => c.e)).toEqual(pictureChoices({ id: "s1", type: "shadows" }, { answer: "sofa" }, "en").choices.map((c) => c.e));
  });

  it("is only for puzzles whose answer is a picture", () => {
    expect(pictureChoices({ id: "s", type: "symbols" }, { answer: "shoe" })).toBeNull();
    expect(pictureChoices({ id: "s", type: "shadows" }, { answer: "" })).toBeNull();
  });
});
