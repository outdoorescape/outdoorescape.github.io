import { describe, expect, it } from "vitest";
import { checkAcrostic, hiddenLetters, runs, skeleton } from "./acrostic.js";
import { acrosticDefaults } from "./defaults.js";

describe("acrostic", () => {
  it("reads first letters of lines, finals counting as ordinary letters", () => {
    const text = "מים בבאר\nעוד מעט\n\nיום חם\nיש צל\nנחל קרוב";
    const r = checkAcrostic({ message: "מעיין", text, mode: "lines" });
    expect(r.ok).toBe(true);
    expect(r.units.map((u) => u.letter).join("")).toBe("מעיינ");
  });

  it("shows which lines are wrong, missing or extra", () => {
    const r = checkAcrostic({ message: "MAP", text: "Mountains\nRivers\n", mode: "lines" });
    expect(r.units.map((u) => u.ok)).toEqual([true, false]);
    expect(r.problems.map((p) => p.code)).toEqual(["ac-wrong", "ac-missing-lines"]);
    expect(r.problems[1].next).toBe("P");
    const extra = checkAcrostic({ message: "MA", text: "Mountains\nAll\nyes", mode: "lines" });
    expect(extra.ok).toBe(true);
    expect(extra.problems[0].code).toBe("ac-extra-lines");
  });

  it("skips quotes and numbers before the first letter, and reads words", () => {
    expect(hiddenLetters('"Look up" - she said', "words").map((u) => u.letter).join("")).toBe("LUSS");
    expect(checkAcrostic({ message: "key", text: "Kind elves yawn", mode: "words" }).ok).toBe(true);
  });

  it("reads every nth letter, ignoring spaces and punctuation", () => {
    // letters: a b c d e f g h i → every 3rd: c f i
    expect(hiddenLetters("ab c, de f gh i", "nth", 3).map((u) => u.letter).join("")).toBe("CFI");
    expect(checkAcrostic({ message: "CFI", text: "ab c, de f gh i", mode: "nth", n: 3 }).ok).toBe(true);
  });

  it("splits text into runs around the hidden letters", () => {
    const text = "Go\nOn";
    const r = runs(text, hiddenLetters(text, "lines"));
    expect(r.map((x) => (x.mark ? `[${x.text}]` : x.text)).join("")).toBe("[G]o\n[O]n");
  });

  it("gives a skeleton to start from", () => {
    expect(skeleton("Hi!", "lines")).toBe("H…\nI…");
  });

  it("has samples whose text spells the message, Spanish included", () => {
    for (const lang of ["he", "en", "es"]) {
      const d = acrosticDefaults(lang);
      const r = checkAcrostic({ message: d.message, text: d.text, mode: d.mode });
      expect(r.ok, lang).toBe(true);
      expect(r.problems, lang).toEqual([]);
    }
    expect(acrosticDefaults("es").message).toBe("FUENTE");
  });
});
