import { describe, expect, it } from "vitest";
import { DISPLAYS, FONTS, fontFor, planFragments, planHalves, planSlider, polygonArea, readGlyph, seenAt, splitPolygon } from "./slider.js";

describe("fonts", () => {
  for (const [name, font] of Object.entries(FONTS)) {
    it(`${name}: every character has its own shape, made of known segments`, () => {
      const segs = Object.keys(DISPLAYS[font.display]);
      const shapes = Object.entries(font.glyphs).map(([c, s]) => {
        for (const x of s) expect(segs, `${c} uses ${x}`).toContain(x);
        return [...s].sort().join(" ");
      });
      const dupes = shapes.filter((s, i) => shapes.indexOf(s) !== i);
      expect(dupes).toEqual([]);
    });
  }

  it("picks the font from the message", () => {
    expect(fontFor("4721")).toBe("digits");
    expect(fontFor("קוד 13")).toBe("hebrew");
    expect(fontFor("CODE 13")).toBe("latin");
  });
});

describe("planSlider", () => {
  for (const message of ["4721", "המפתח", "OPEN 13"]) {
    it(`completes "${message}" only at the right position`, () => {
      const plan = planSlider({ message, extra: 6, seed: 2 });
      expect(plan.problems).toEqual([]);
      const read = (off) => seenAt(plan, off).map((segs, i) => (plan.slots[i].char === " " ? " " : readGlyph(plan, segs) ?? "?")).join("");
      expect(read(plan.offset)).toBe([...message].map((c) => c.toUpperCase()).join(""));
      for (let off = 0; off < plan.slider.length - plan.slots.length + 1; off++) {
        if (off !== plan.offset) expect(read(off)).not.toBe(read(plan.offset));
      }
    });
  }

  it("never gives a whole character to one side", () => {
    const plan = planSlider({ message: "0123456789", seed: 5 });
    for (const s of plan.slots) {
      expect(s.card.length).toBeGreaterThan(0);
      expect(s.slider.length).toBeGreaterThan(0);
    }
  });

  it("maps Hebrew final letters to regular ones", () => {
    expect(planSlider({ message: "שלום" }).slots[3].char).toBe("מ");
  });

  it("reports characters the display can't show", () => {
    expect(planSlider({ message: "A+B" }).problems[0].code).toBe("unsupported");
  });
});

describe("planHalves", () => {
  it("puts the message's bottom halves on the strip at the winning offset", () => {
    const plan = planHalves({ message: "המפתח 13", extra: 5, seed: 3 });
    expect(plan.strip.slice(plan.offset, plan.offset + plan.slots.length).join("")).toBe("המפתח 13");
    expect(plan.strip).toHaveLength(plan.slots.length + 5);
    expect(plan.rtl).toBe(true);
  });

  it("fills the rest with characters of the same kind", () => {
    const plan = planHalves({ message: "4721", extra: 8, seed: 1 });
    for (const c of plan.strip) expect(c).toMatch(/[0-9]/);
  });
});

describe("planFragments", () => {
  const sumArea = (polys) => polys.reduce((s, p) => s + polygonArea(p), 0);

  it("cuts each letter into pieces that cover the whole box, split between card and slider", () => {
    const plan = planFragments({ message: "המפתח", seed: 2 });
    for (const s of plan.slots) {
      expect(sumArea(s.card) + sumArea(s.slider)).toBeCloseTo(1, 6);
      expect(s.card.length).toBeGreaterThan(0);
      expect(s.slider.length).toBeGreaterThan(0);
      expect(sumArea(s.card)).toBeGreaterThan(0.2);
      expect(sumArea(s.card)).toBeLessThan(0.8);
    }
  });

  it("puts the message's slider pieces at the winning offset, decoys elsewhere", () => {
    const plan = planFragments({ message: "שלום", extra: 5, seed: 4 });
    const at = plan.strip.slice(plan.offset, plan.offset + 4);
    expect(at.map((x) => x.char).join("")).toBe("שלום");
    at.forEach((x, i) => expect(x.pieces).toBe(plan.slots[i].slider));
    expect(plan.strip).toHaveLength(9);
  });

  it("splits a square into two pieces along a line", () => {
    const parts = splitPolygon([[0, 0], [1, 0], [1, 1], [0, 1]], [0.5, 0.5], [0, 1]);
    expect(parts.map(polygonArea)).toEqual([0.5, 0.5]);
  });
});

describe("Spanish", () => {
  it("draws accented letters as plain ones in segments", () => {
    const plan = planSlider({ message: "CANCIÓN", seed: 3 });
    expect(plan.problems).toEqual([]);
    const read = seenAt(plan, plan.offset).map((segs) => readGlyph(plan, segs)).join("");
    expect(read).toBe("CANCION");
  });

  it("cuts a message with Ñ into fragments, with Ñ among the decoys", async () => {
    const { needsFragments } = await import("./slider.js");
    expect(needsFragments("AÑO")).toBe(true);
    expect(needsFragments("OPEN")).toBe(false);
    expect(needsFragments("המפתח")).toBe(true);
    expect(planSlider({ message: "AÑO" }).problems[0].code).toBe("unsupported");
    const plan = planFragments({ message: "AÑO", extra: 40, seed: 2 });
    expect(plan.problems).toEqual([]);
    expect(plan.rtl).toBe(false);
    expect(plan.slots.map((s) => s.char).join("")).toBe("AÑO");
    const halves = planHalves({ message: "Año", extra: 60, seed: 1 });
    expect(halves.strip.slice(halves.offset, halves.offset + 3).join("")).toBe("Año");
    const decoys = [1, 2, 3, 4, 5].flatMap((seed) => planHalves({ message: "Año", extra: 60, seed }).strip);
    expect(decoys).toContain("Ñ");
  });
});
