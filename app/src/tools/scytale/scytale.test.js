import { describe, expect, it } from "vitest";
import { layoutStrip, planScytale, windingGeometry } from "./scytale.js";

const base = { rodD: 30, stripW: 12, fontPt: 14, lettersPerTurn: 0, keepSpaces: false, filler: "random", seed: 1 };

/**
 * Wind the strip around a rod of diameter rodD and read it: each letter's
 * distance along the strip gives its turn and its angle around the rod; the
 * letters at about the same angle form a row, read one turn after another.
 */
function windAndRead(plan, rodD) {
  const { turnLength } = windingGeometry(rodD, plan.stripW);
  const rows = new Map();
  plan.strip.forEach((cell, k) => {
    const s = (k + 0.5) * plan.pitch;
    const turn = Math.floor(s / turnLength);
    const angle = (s % turnLength) / turnLength; // 0..1 around the rod
    const row = Math.round(angle * plan.perTurn - 0.5);
    if (!rows.has(row)) rows.set(row, []);
    rows.get(row).push({ turn, char: cell.char, filler: cell.filler });
  });
  return [...rows.keys()]
    .sort((a, b) => a - b)
    .map((r) => rows.get(r).sort((a, b) => a.turn - b.turn))
    .flat()
    .filter((c) => !c.filler)
    .map((c) => c.char)
    .join("");
}

describe("planScytale", () => {
  for (const message of ["המפתח מתחת לסלע הפטרייה", "The key is under the mushroom rock", "קוד 1379"]) {
    it(`reads back "${message}" on the right rod`, () => {
      const plan = planScytale({ ...base, message });
      expect(plan.problems.filter((p) => p.level === "error")).toEqual([]);
      expect(windAndRead(plan, base.rodD)).toBe(message.replace(/\s/g, ""));
      expect(plan.turns).toBeGreaterThanOrEqual(3);
    });
  }

  it("does not read back on a rod that is too thick", () => {
    const message = "the quick brown fox jumps over the lazy dog again and again";
    const plan = planScytale({ ...base, message });
    expect(windAndRead(plan, base.rodD + 2 * plan.tolerance + 2)).not.toBe(message.replace(/\s/g, ""));
  });

  it("does not show the message in order on the flat strip", () => {
    const message = "המפתחמתחתלסלעהפטרייה";
    const plan = planScytale({ ...base, message });
    expect(plan.strip.map((c) => c.char).join("")).not.toContain(message.slice(0, 4));
  });

  it("keeps spaces when asked", () => {
    const plan = planScytale({ ...base, message: "ab cd ef gh", keepSpaces: true });
    expect(windAndRead(plan, base.rodD)).toBe("ab cd ef gh");
  });

  it("rejects a strip too wide for the rod", () => {
    const plan = planScytale({ ...base, rodD: 5, stripW: 20, message: "abc" });
    expect(plan.problems[0].code).toBe("strip-too-wide");
  });

  it("warns when the letters are crowded", () => {
    const plan = planScytale({ ...base, message: "abcdefghij", lettersPerTurn: 40 });
    expect(plan.problems.map((p) => p.code)).toContain("crowded");
  });

  it("needs a message", () => {
    expect(planScytale({ ...base, message: "  " }).problems[0].code).toBe("no-message");
  });
});

describe("layoutStrip", () => {
  it("cuts the strip into pieces that fit the page and keeps every letter", () => {
    const plan = planScytale({ ...base, message: "x".repeat(120), rodD: 60 });
    const { pages } = layoutStrip(plan, { frameW: 178, frameH: 269 });
    const pieces = pages.flat();
    expect(pieces.reduce((n, p) => n + p.count, 0)).toBe(plan.strip.length);
    for (const p of pieces) {
      expect(p.y + p.length).toBeLessThanOrEqual(269);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x + plan.stripW).toBeLessThanOrEqual(178 + 1e-9);
    }
  });
});

describe("scytale in Spanish", () => {
  it("reads back a Spanish message, Ñ and accents kept, with Spanish filler", () => {
    const message = "La llave está bajo el árbol del año";
    for (let seed = 1; seed < 6; seed++) {
      const plan = planScytale({ ...base, message, seed });
      expect(plan.problems.filter((p) => p.level === "error")).toEqual([]);
      expect(plan.rtl).toBe(false);
      expect(windAndRead(plan, base.rodD)).toBe(message.replace(/\s/g, ""));
      for (const c of plan.strip.filter((c) => c.filler)) expect(c.char).toMatch(/^[a-zñ]$/);
    }
  });

  it("starts with the Spanish example in Spanish", async () => {
    const { scytaleDefaults } = await import("./defaults.js");
    expect(scytaleDefaults("es").message).not.toMatch(/[\u0590-\u05FF]/);
  });
});
