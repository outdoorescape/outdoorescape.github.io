import { describe, expect, it } from "vitest";
import { makeKey, pigpen, planSymbols, shapes } from "./symbols.js";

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
});
