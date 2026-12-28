import { describe, expect, it } from "vitest";
import { decode, discSizes, encode, planWheel, wheelAlphabetFor } from "./wheel.js";
import { wheelDefaults } from "./defaults.js";

describe("cipher wheel", () => {
  it("round-trips Hebrew, mapping final letters to regular ones", () => {
    const c = encode("שלום עולם", 3, "he");
    expect(c).not.toBe("שלום עולם");
    expect(decode(c, 3, "he")).toBe("שלומ עולמ");
  });

  it("wraps around the end of the alphabet", () => {
    expect(encode("XYZ", 3, "en")).toBe("ABC");
    expect(encode("ת", 1, "he")).toBe("א");
  });

  it("keeps digits and punctuation", () => {
    expect(encode("Box 13!", 1, "en")).toBe("CPY 13!");
  });

  it("matches the wheel: the clue pair is one shift apart", () => {
    const plan = planWheel({ message: "המפתח במערה", shift: 5 });
    expect(plan.shift).toBe(5);
    expect(encode(plan.clue.outer, plan.shift, "he")).toBe(plan.clue.inner);
  });

  it("picks a non-zero shift when asked for random", () => {
    for (let seed = 1; seed < 30; seed++) {
      const plan = planWheel({ message: "abc", shift: 0, seed });
      expect(plan.shift).toBeGreaterThan(0);
      expect(plan.shift).toBeLessThan(26);
    }
  });

  it("lists characters that are not on the wheel", () => {
    const plan = planWheel({ message: "שלום world", shift: 2 });
    expect(plan.problems.map((p) => p.code)).toContain("off-wheel");
  });

  it("fits both discs on the page", () => {
    for (const frame of [{ frameW: 178, frameH: 269, mark: 6 }, { frameW: 91, frameH: 134, mark: 4 }]) {
      const { outer, inner, gap } = discSizes(frame);
      expect(outer + inner + gap).toBeLessThanOrEqual(frame.frameH - 2 * frame.mark + 1e-9);
      expect(outer).toBeLessThanOrEqual(frame.frameW);
    }
  });

  it("turns a Spanish wheel of 27 letters, Ñ after N, accents taken off", () => {
    expect(wheelAlphabetFor("La montaña")).toBe("es");
    expect(wheelAlphabetFor("Under the rock")).toBe("en");
    expect(encode("N", 1, "es")).toBe("Ñ");
    expect(encode("Z", 1, "es")).toBe("A");
    expect(decode(encode("canción", 4, "es"), 4, "es")).toBe("CANCION");
    const plan = planWheel({ ...wheelDefaults("es"), shift: 3 });
    expect(plan.name).toBe("es");
    expect(plan.alphabet).toHaveLength(27);
    expect(plan.problems).toEqual([]);
    expect(plan.plain).toBe("LA LLAVE ESTA BAJO LA ROCA DE LA SETA");
    expect(encode(plan.clue.outer, plan.shift, "es")).toBe(plan.clue.inner);
  });
});
