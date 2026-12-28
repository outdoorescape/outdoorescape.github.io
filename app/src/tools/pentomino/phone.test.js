import { describe, it, expect } from "vitest";
import { pentominoCard } from "./phone.js";
import { planPentomino } from "./pentomino.js";

describe("pentomino phone card", () => {
  it("shows the pieces and the outline from the printed page, then boxes for the code", () => {
    const card = pentominoCard({ code: "472", pieces: 5, seed: 1 }, "en");
    expect(card.d).toBe("ltr");
    expect(card.b.filter((b) => b.fig).map((b) => b.fig)).toEqual(["pt-legend", "pt-shape"]);
    expect(card.b.at(-1)).toMatchObject({ f: [3], ltr: 1 });
    expect(card.b[0].h).toBe("Fill the shape");
  });

  it("starts from the tool's defaults", () => {
    expect(pentominoCard({}, "en").b.at(-1).f).toEqual([3]);
  });

  it("speaks Hebrew and Spanish", () => {
    expect(pentominoCard({}, "he").d).toBe("rtl");
    expect(pentominoCard({}, "es").b[0].h).toBe("Rellenad la forma");
  });

  it("keeps the code and the filling out", () => {
    const s = { code: "907315", pieces: 8, seed: 2 };
    const plan = planPentomino(s);
    const json = JSON.stringify(pentominoCard(s, "en"));
    expect(json).not.toContain("907315");
    for (const p of plan.pieces) expect(json).not.toContain(`"${p.name}"`);
  });

  it("gives none when the settings can't make a puzzle", () => {
    expect(pentominoCard({ code: "" }, "en")).toBeNull();
  });
});
