import { describe, expect, it } from "vitest";
import { pyramidCard } from "./phone.js";
import { planPyramid } from "./pyramid.js";

const en = { code: "352", rows: 5, level: "medium", seed: 1 };

describe("pyramid phone card", () => {
  it("lays the pyramid out from the top down, given bricks and boxes", () => {
    const card = pyramidCard(en, "en");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Number pyramid");
    const grid = card.b.find((b) => b.g);
    expect(grid).toMatchObject({ center: 1, num: 1, ltr: 1 });
    expect(grid.g.map((r) => r.length)).toEqual([1, 2, 3, 4, 5]);
    expect(grid.g[0]).toEqual(["?*"]); // the top: the code, shaded
    const plan = planPyramid(en);
    const shown = grid.g.flat().filter((v) => v[0] !== "?");
    expect(shown).toHaveLength(plan.given.length);
    // the base as printed, left to right
    expect(grid.g[4].map((v, i) => (v === "?" ? null : +v))).toEqual(
      plan.rows[0].map((v, i) => (plan.given.includes(`0,${i}`) ? v : null)),
    );
  });

  it("follows the tool's defaults with empty settings", () => {
    expect(pyramidCard({}, "en")).toEqual(pyramidCard({ code: "352", rows: 5, level: "medium", seed: 1 }, "en"));
  });

  it("never holds the code or a brick that isn't printed", () => {
    for (const level of ["easy", "medium", "hard"]) {
      const s = { ...en, level };
      const plan = planPyramid(s);
      const card = pyramidCard(s, "en");
      expect(JSON.stringify(card)).not.toContain("352");
      const g = card.b.find((b) => b.g).g;
      plan.rows.forEach((row, r) =>
        row.forEach((v, i) => {
          const cell = g[plan.n - 1 - r][i];
          expect(cell).toBe(plan.given.includes(`${r},${i}`) ? String(v) : r === plan.n - 1 ? "?*" : "?");
        }),
      );
    }
  });

  it("reads right to left in Hebrew, the pyramid still left to right", () => {
    const card = pyramidCard({ ...en, title: " ", instructions: "" }, "he");
    expect(card.d).toBe("rtl");
    expect(card.b[0].h).toBe("פירמידת מספרים");
    expect(card.b[1].p).toContain("לבנה");
    expect(card.b.find((b) => b.g).ltr).toBe(1);
  });

  it("keeps the organisers' own title and instruction", () => {
    const card = pyramidCard({ ...en, title: "The tower", instructions: "Add them up" }, "en");
    expect(card.b[0].h).toBe("The tower");
    expect(card.b[1].p).toBe("Add them up");
  });

  it("is null when the settings have errors", () => {
    expect(pyramidCard({ ...en, code: "" }, "en")).toBeNull();
    expect(pyramidCard({ ...en, code: "12a" }, "en")).toBeNull();
    expect(pyramidCard({ ...en, code: "5" }, "en")).toBeNull();
  });
});
