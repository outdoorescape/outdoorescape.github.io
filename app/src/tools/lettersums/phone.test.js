import { describe, expect, it } from "vitest";
import { planLetterSums } from "./lettersums.js";
import { letterSumsCard } from "./phone.js";

const strip = (t) => t.replace(/\u200e/g, "");

describe("letter sums phone card", () => {
  it("writes the sum in columns, the letters given, and boxes for the code", () => {
    const s = { code: "472", level: "easy", seed: 1 };
    const card = letterSumsCard(s, "en");
    const plan = planLetterSums({ code: "472", level: "easy", seed: 1 });
    expect(card.d).toBe("ltr");
    expect(card.b[0].p).toContain("different digit");
    const lines = strip(card.b.find((b) => b.c).c).split("\n");
    expect(lines).toHaveLength(4);
    expect(lines[1].startsWith("+")).toBe(true);
    expect(lines[3].replace(/\s/g, "")).toBe(plan.rows[2]);
    // Right-aligned: every row ends in the same column.
    expect(new Set([lines[0], lines[1], lines[3]].map((l) => l.length)).size).toBe(1);
    expect(card.b.find((b) => b.fill)).toEqual({ fill: "The code:", f: [3], ltr: 1 });
    expect(strip(card.b.at(-1).c).replace(/\s/g, "")).toBe(plan.codeWord.join(""));
  });

  it("uses Hebrew letters and reads right to left in Hebrew, with a title", () => {
    const card = letterSumsCard({ code: "58", level: "medium", title: "התרגיל", seed: 2 }, "he");
    expect(card.d).toBe("rtl");
    expect(card.b[0]).toEqual({ h: "התרגיל" });
    expect(card.b.find((b) => b.c).c).toMatch(/[\u05d0-\u05ea]/);
    expect(card.b.find((b) => b.c).c).not.toMatch(/[A-Z]/);
  });

  it("never holds the code or the numbers", () => {
    for (const [code, level, lang] of [["472", "easy", "en"], ["9031", "medium", "he"], ["58", "hard", "en"]]) {
      const card = letterSumsCard({ code, level, seed: 1 }, lang);
      const plan = planLetterSums({ code, level, alphabet: lang === "he" ? "אבגדהוזחטיכלמנסעפצקרשת" : undefined, seed: 1 });
      const json = JSON.stringify(card);
      expect(json).not.toContain(code);
      plan.numbers.forEach((n) => expect(json).not.toContain(String(n)));
    }
  });

  it("is null when the settings have errors", () => {
    expect(letterSumsCard({ code: "" }, "en")).toBeNull();
    expect(letterSumsCard({ code: "1234567" }, "en")).toBeNull();
    expect(letterSumsCard({}, "he")).toBeNull();
  });
});

describe("letter sums in Spanish", () => {
  it("uses the Spanish letters, left to right, with Spanish labels", () => {
    const card = letterSumsCard({ code: "472", level: "easy", seed: 1 }, "es");
    expect(card.d).toBe("ltr");
    expect(card.b.some((b) => b.p === "Cada letra es una cifra distinta. Ningún número empieza por 0.")).toBe(true);
    const plan = planLetterSums({ code: "472", level: "easy", alphabet: "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ", seed: 1 });
    expect(strip(card.b.find((b) => b.c && b.c.includes("+")).c)).toContain(plan.rows[0].split("").join(" "));
  });
});
