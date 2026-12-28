import { describe, expect, it } from "vitest";
import { lettersOf, planJumble, written } from "./jumble.js";

const spelled = (p) => p.items.filter((it) => it.circle >= 0).map((it) => it.word[it.circle]).join("");

describe("word jumble", () => {
  it("circles a letter in each word so the circles spell the answer", () => {
    const p = planJumble({ answer: "Class", words: "camel\nsand\nwells\nrock\npalm = a tree" });
    expect(p.problems).toEqual([]);
    expect(spelled(p)).toBe("CLASS");
    // Each word is used once, mixed, and keeps its clue.
    expect(new Set(p.items.map((it) => it.word.join(""))).size).toBe(5);
    for (const it of p.items) {
      expect([...it.mixed].sort()).toEqual([...it.word].sort());
      expect(it.mixed.join("")).not.toBe(it.word.join(""));
    }
    expect(p.items.find((it) => it.word.join("") === "PALM").clue).toBe("a tree");
  });

  it("moves a word to where it is needed", () => {
    // ROCK alone has an R; RAIN would take it first without a matching.
    const p = planJumble({ answer: "RA", words: "rain\nrock" });
    expect(p.problems).toEqual([]);
    expect(spelled(p)).toBe("RA");
  });

  it("treats Hebrew final letters as the plain ones", () => {
    expect(lettersOf("שלום!")).toEqual(["ש", "ל", "ו", "מ"]);
    expect(written(["ש", "ל", "ו", "מ"])).toBe("שלום");
    const p = planJumble({ answer: "מים", words: "שלום\nים\nמלח" });
    expect(p.problems).toEqual([]);
    expect(spelled(p)).toBe("מימ");
  });

  it("says what is missing", () => {
    expect(planJumble({ answer: "ZOO", words: "camel\nlion\nbear" }).problems[0].code).toBe("jb-missing");
    expect(planJumble({ answer: "SEA", words: "sand" }).problems[0].code).toBe("jb-few");
    expect(planJumble({ answer: "", words: "sand" }).problems[0].code).toBe("jb-no-answer");
    const extra = planJumble({ answer: "AB", words: "cab\nbat\nsun" });
    expect(extra.problems[0].code).toBe("jb-extra");
    expect(extra.items.at(-1).circle).toBe(-1);
  });
});

describe("Spanish", () => {
  it("plans the Spanish sample with no problems", async () => {
    const { jumbleDefaults } = await import("./defaults.js");
    const es = jumbleDefaults("es");
    const plan = planJumble(es);
    expect(plan.problems).toEqual([]);
    expect(spelled(plan)).toBe("POZO");
  });

  it("takes accents off and keeps Ñ", () => {
    expect(lettersOf("canción").join("")).toBe("CANCION");
    expect(lettersOf("niño").join("")).toBe("NIÑO");
  });
});
