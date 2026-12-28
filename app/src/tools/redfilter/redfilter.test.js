import { describe, expect, it } from "vitest";
import { fitMessage, makeNoise, MESSAGE_COLORS, NOISE_COLORS, planRedFilter, redLevel } from "./redfilter.js";

describe("red filter colours", () => {
  it("noise is bright through a red filter and the message is dark", () => {
    for (const c of NOISE_COLORS) expect(redLevel(c)).toBeGreaterThan(0.85);
    for (const c of Object.values(MESSAGE_COLORS)) expect(redLevel(c)).toBeLessThan(0.55);
  });
});

describe("fitMessage", () => {
  it("wraps into lines that fit the area", () => {
    const { size, lines } = fitMessage("המפתח מתחת לסלע הפטרייה", 170, 240);
    expect(lines.join(" ")).toBe("המפתח מתחת לסלע הפטרייה");
    const widest = Math.max(...lines.map((l) => [...l].length));
    expect(widest * size * 0.62).toBeLessThanOrEqual(170 + 1e-9);
    expect(lines.length * size * 1.25).toBeLessThanOrEqual(240 + 1e-9);
    expect(size).toBeGreaterThan(15);
  });
});

describe("makeNoise", () => {
  it("is repeatable for a seed, different for another, and stays on the area", () => {
    const opts = { width: 170, height: 240, seed: 4 };
    expect(makeNoise(opts)).toEqual(makeNoise(opts));
    expect(makeNoise({ ...opts, seed: 5 })).not.toEqual(makeNoise(opts));
    for (const it of makeNoise(opts).filter((i) => i.type === "letter")) {
      expect(it.x).toBeGreaterThanOrEqual(0);
      expect(it.x).toBeLessThanOrEqual(170);
    }
  });

  it("density changes the amount of noise", () => {
    const n = (density) => makeNoise({ width: 100, height: 100, density }).length;
    expect(n("low")).toBeLessThan(n("medium"));
    expect(n("medium")).toBeLessThan(n("high"));
  });
});

describe("planRedFilter", () => {
  it("needs a message and detects direction", () => {
    expect(planRedFilter({ message: " " }).problems[0].code).toBe("no-message");
    expect(planRedFilter({ message: "שלום" }).rtl).toBe(true);
    expect(planRedFilter({ message: "hello" }).rtl).toBe(false);
  });
});

describe("red filter in Spanish", () => {
  it("reads a Spanish message left to right and fills the noise with Spanish letters", () => {
    const plan = planRedFilter({ message: "La llave está bajo la roca", lang: "es" });
    expect(plan.rtl).toBe(false);
    expect(plan.lang).toBe("es");
    expect(planRedFilter({ message: "hello" }).lang).toBe("en");
    expect(planRedFilter({ message: "שלום", lang: "es" }).lang).toBe("he");
    const letters = makeNoise({ width: 300, height: 300, rtl: false, lang: "es", kinds: "letters", seed: 2 }).map((i) => i.char);
    expect(letters.every((c) => /^[A-ZÑ]$/.test(c))).toBe(true);
    expect(letters).toContain("Ñ");
  });
});
