import { describe, expect, it } from "vitest";
import { fitSizes, makeKey, pigpen, planSymbols, shapes } from "./symbols.js";

const sig = (s) => JSON.stringify(s);

describe("symbol sets", () => {
  for (const [name, set] of [["pigpen", pigpen], ["shapes", shapes]]) {
    it(`${name} has at least 26 different symbols`, () => {
      const all = set().map(sig);
      expect(all.length).toBeGreaterThanOrEqual(26);
      expect(new Set(all.slice(0, 26)).size).toBe(26);
    });
  }
});

describe("planSymbols", () => {
  it("gives every Hebrew letter its own symbol and maps finals to regular letters", () => {
    const plan = planSymbols({ message: "שלום עולם", set: "pigpen" });
    expect(plan.key).toHaveLength(22);
    expect(new Set(plan.key.map((k) => sig(k.symbol))).size).toBe(22);
    const [w1, w2] = plan.words;
    expect(w1.map((tk) => tk.letter).join("")).toBe("שלומ");
    expect(sig(w1[3].symbol)).toBe(sig(w2[3].symbol)); // ם and ם
  });

  it("reads Spanish accents as their base letters, and gives Ñ a symbol where the set has room", () => {
    const plan = planSymbols({ message: "Debajo del cojín del sofá" });
    expect(plan.problems).toEqual([]);
    expect(plan.rtl).toBe(false);
    expect(plan.words[2].map((tk) => tk.letter).join("")).toBe("COJIN");
    const shaped = planSymbols({ message: "El niño", set: "shapes" });
    expect(shaped.problems).toEqual([]);
    expect(shaped.key.map((k) => k.letter)).toContain("Ñ");
    expect(new Set(shaped.key.map((k) => k.symbol)).size).toBe(27);
    // Pigpen has 26 symbols: the Ñ stays a letter, with a warning.
    expect(planSymbols({ message: "El niño" }).problems.map((p) => p.code)).toEqual(["off-wheel"]);
  });

  it("keeps digits as they are", () => {
    const plan = planSymbols({ message: "box 13", set: "shapes" });
    expect(plan.words[1].map((tk) => tk.char).join("")).toBe("13");
  });

  it("shuffles the key only when asked, and the same seed gives the same key", () => {
    const plain = makeKey("en", "pigpen", false, 1).map((k) => sig(k.symbol));
    const a = makeKey("en", "pigpen", true, 3).map((k) => sig(k.symbol));
    const b = makeKey("en", "pigpen", true, 3).map((k) => sig(k.symbol));
    expect(a).not.toEqual(plain);
    expect(a).toEqual(b);
  });

  it("shrinks the symbols and the key to fit a small page", () => {
    const { words, key } = planSymbols({ message: "The key is under the mushroom rock" });
    const a4 = fitSizes(words, key.length, { size: 12, width: 166, height: 240 });
    expect(a4).toEqual({ size: 12, keySize: 9 });
    const a6 = fitSizes(words, key.length, { size: 12, width: 79, height: 112, keyHeight: 105 });
    expect(a6.size).toBeLessThan(12);
    expect(8 * a6.size).toBeLessThanOrEqual(79); // MUSHROOM on one line
    expect(a6.keySize).toBeLessThan(9);
  });

  it("keeps the message's rows, and leaves room for them", () => {
    const plan = planSymbols({ message: "under the\nrock" });
    expect(plan.words.map((w) => !!w.br)).toEqual([false, false, true]);
    const one = fitSizes(planSymbols({ message: "under the rock" }).words, 26, { size: 12, width: 180, height: 18 });
    const two = fitSizes(plan.words, 26, { size: 12, width: 180, height: 18 });
    expect(two.size).toBeLessThan(one.size);
  });
});
