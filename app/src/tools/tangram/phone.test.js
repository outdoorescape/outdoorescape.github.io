import { describe, it, expect } from "vitest";
import { tangramCard } from "./phone.js";
import { planTangram } from "./tangram.js";
import { tangramOf } from "../../play/phonePuzzles.js";

describe("tangram phone card", () => {
  it("shows the pieces and the outline from the printed page, then boxes for the code", () => {
    const card = tangramCard({ code: "472", seed: 1 }, "en");
    expect(card.d).toBe("ltr");
    expect(card.b.filter((b) => b.fig).map((b) => b.fig)).toEqual(["tg-legend", "tg-shape"]);
    expect(card.b.at(-1)).toMatchObject({ f: [3], ltr: 1 });
    expect(card.b[0].h).toBe("Fill the silhouette");
  });

  it("speaks Hebrew and Spanish", () => {
    expect(tangramCard({}, "he").d).toBe("rtl");
    expect(tangramCard({}, "es").b[0].h).toBe("Rellenad la silueta");
  });

  it("gives none when the settings can't make a puzzle", () => {
    expect(tangramCard({ code: "" }, "en")).toBeNull();
  });
});

describe("tangram on the screen", () => {
  const st = { type: "tangram" };
  it("gives the outline, the marks and the pieces with their digits, never the filling or the code", () => {
    const s = { code: "90513", seed: 2, phone: true };
    const plan = planTangram(s);
    const tg = tangramOf(st, () => s);
    expect(tg.t).toEqual(plan.tris);
    expect(tg.m.map(([, , n]) => n)).toEqual([1, 2, 3, 4, 5]);
    expect(tg.p.map(([name]) => name)).toEqual(["L1", "L2", "M", "Q", "P", "S1", "S2"]);
    const json = JSON.stringify(tg);
    expect(json).not.toContain("90513");
    // No piece's place in the shape: only its name, kind and digit.
    expect(tg.p.every((p) => p.length === 3)).toBe(true);
  });

  it("only when the screen version is chosen", () => {
    expect(tangramOf(st, () => ({ code: "472" }))).toBeNull();
    expect(tangramOf({ type: "pentomino" }, () => ({ phone: true }))).toBeNull();
  });
});
