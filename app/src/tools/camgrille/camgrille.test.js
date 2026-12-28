import { describe, expect, it } from "vitest";
import { autoSize, lettersOf, MAX_LETTERS, phoneMask, planCamGrille, readingOrder } from "./camgrille.js";

describe("camera grille", () => {
  it("reads the answer through its windows, in reading order", () => {
    for (const message of ["המפתח מתחת לסלע", "UNDER THE BENCH", "4821"]) {
      for (let seed = 1; seed < 6; seed++) {
        const plan = planCamGrille({ message, seed });
        expect(plan.problems).toEqual([]);
        expect(plan.windows.map((k) => plan.grid[k]).join("")).toBe(lettersOf(message).join(""));
        expect(new Set(plan.windows).size).toBe(plan.windows.length);
        expect(readingOrder(plan.windows, plan.size, plan.rtl)).toEqual(plan.windows);
      }
    }
  });

  it("reads Hebrew from the right, and English from the left", () => {
    expect(readingOrder([0, 1, 5], 5, true)).toEqual([1, 0, 5]);
    expect(readingOrder([1, 0, 5], 5, false)).toEqual([0, 1, 5]);
  });

  it("chooses a grid big enough to hide the answer", () => {
    expect(autoSize(4)).toBe(5);
    expect(autoSize(20)).toBe(7);
    const plan = planCamGrille({ message: "abcdefghijklmnop" });
    expect(plan.size * plan.size).toBeGreaterThanOrEqual(16 * 2);
    expect(plan.grid).toHaveLength(plan.size * plan.size);
  });

  it("says when the answer doesn't fit", () => {
    expect(planCamGrille({ message: " !" }).problems[0].code).toBe("cg-empty");
    expect(planCamGrille({ message: "A".repeat(MAX_LETTERS + 1) }).problems[0].code).toBe("cg-long");
    expect(planCamGrille({ message: "ABCDEFGHIJKLMNOP", size: 5 }).problems[0].code).toBe("cg-small");
  });

  it("gives the phone the windows, not the letters", () => {
    const plan = planCamGrille({ message: "WELL", seed: 3 });
    const mask = phoneMask(plan);
    expect(mask).toEqual({ k: "g", n: plan.size, w: plan.windows });
    expect(JSON.stringify(mask)).not.toMatch(/[A-Z]/);
  });
});

describe("camera grille in Spanish", () => {
  it("keeps Ñ, drops accents and fills with the Spanish alphabet", () => {
    expect(lettersOf("¡El año, canción!").join("")).toBe("ELAÑOCANCION");
    for (let seed = 1; seed < 6; seed++) {
      const plan = planCamGrille({ message: "Bajo el árbol del año", seed, lang: "es" });
      expect(plan.problems).toEqual([]);
      expect(plan.rtl).toBe(false);
      expect(plan.windows.map((k) => plan.grid[k]).join("")).toBe("BAJOELARBOLDELAÑO");
      expect(plan.grid.every((c) => /^[A-ZÑ]$/.test(c))).toBe(true);
    }
  });

  it("puts the windows in the same cells whatever the filler's alphabet", () => {
    const a = planCamGrille({ message: "Bajo el banco", seed: 4 });
    const b = planCamGrille({ message: "Bajo el banco", seed: 4, lang: "es" });
    expect(b.windows).toEqual(a.windows);
  });
});
