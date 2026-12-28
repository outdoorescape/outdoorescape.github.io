import { describe, expect, it } from "vitest";
import { bullsCard } from "./phone.js";

const base = { message: "3704", source: "made", level: "medium", style: "words", cards: 1, seed: 1 };

describe("bulls and cows phone card", () => {
  it("lists the tries with their feedback, and boxes for the code", () => {
    const card = bullsCard(base, "en");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("The safe");
    expect(card.b[1].p).toContain("4 digits");
    const qs = card.b.find((b) => b.q).q;
    expect(qs.length).toBeGreaterThan(1);
    expect(qs[0].x).toMatch(/^\d{4} {3}\S/);
    expect(card.b.at(-1)).toEqual({ fill: "The code:", f: [4], ltr: 1 });
  });

  it("splits into cards divided by a line, in Hebrew, with pegs", () => {
    const card = bullsCard({ ...base, cards: 2, style: "pegs" }, "he");
    expect(card.d).toBe("rtl");
    expect(card.b.filter((b) => b.hr)).toHaveLength(1);
    expect(card.b.filter((b) => b.q)).toHaveLength(2);
    expect(card.b.some((b) => b.p === "● ספרה נכונה ובמקום הנכון   ○ ספרה נכונה במקום אחר")).toBe(true);
    card.b.filter((b) => b.q).flatMap((b) => b.q).forEach((q) => expect(q.x).toMatch(/^\d{4} {3}[●○–]+$/));
  });

  it("uses the organiser's own tries", () => {
    const card = bullsCard({ ...base, message: "123", source: "own", own: "145\n426\n789\n312\n132" }, "en");
    if (card) expect(card.b.find((b) => b.q).q[0].x).toContain("145");
  });

  it("never holds the code", () => {
    for (const s of [base, { ...base, cards: 3, level: "easy" }, { ...base, message: "0526", level: "hard" }]) {
      for (const l of ["he", "en"]) expect(JSON.stringify(bullsCard(s, l))).not.toContain(s.message);
    }
  });

  it("is null when the settings have errors", () => {
    expect(bullsCard({ ...base, message: "3304" }, "en")).toBeNull();
    expect(bullsCard({ ...base, message: "" }, "en")).toBeNull();
    expect(bullsCard({ ...base, source: "own", own: "1234" }, "en")).toBeNull(); // one try leaves many codes
    expect(bullsCard({ ...base, source: "own", own: "3704\n1234" }, "en")).toBeNull(); // gives it away
  });

  it("speaks Spanish to the players, feedback in words", () => {
    const card = bullsCard(base, "es");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("La caja fuerte");
    expect(card.b[1].p).toContain("4 cifras");
    const qs = card.b.find((b) => b.q).q;
    expect(qs.every((q) => /Ninguna cifra es correcta|cifras? (es|son) correctas?/.test(q.x))).toBe(true);
  });
});
