import { describe, expect, it } from "vitest";
import { columnLabels, coordinate, planMap } from "./map.js";

const read = (plan) => plan.clues.map((w) => w.map((l) => plan.grid[l.r][l.c]).join("")).join(" ");

describe("labels", () => {
  it("names columns with Latin letters, Hebrew letters or numbers", () => {
    expect(columnLabels("latin", 28).slice(24)).toEqual(["Y", "Z", "AA", "AB"]);
    expect(columnLabels("hebrew", 3)).toEqual(["א", "ב", "ג"]);
    expect(coordinate("latin", 2, 3)).toBe("C4");
    expect(coordinate("hebrew", 2, 3)).toBe("ג4");
    expect(coordinate("numbers", 2, 3)).toBe("3,4");
  });
});

describe("planMap", () => {
  it("puts each letter of the message in its own cell, read back through the clues", () => {
    const plan = planMap({ message: "Dig here now", rows: 6, cols: 6, seed: 2 });
    expect(read(plan)).toBe("DIG HERE NOW");
    const cells = plan.clues.flat().map((l) => `${l.r},${l.c}`);
    expect(new Set(cells).size).toBe(cells.length);
    expect(plan.grid.flat().every(Boolean)).toBe(true);
  });

  it("can reuse a cell for a repeated letter", () => {
    const plan = planMap({ message: "ABBA", rows: 2, cols: 2, reuse: true, fill: "none" });
    expect(read(plan)).toBe("ABBA");
    expect(plan.grid.flat().filter(Boolean)).toHaveLength(2);
  });

  it("leaves free cells empty without decoys", () => {
    const plan = planMap({ message: "שלום", rows: 5, cols: 5, fill: "none", labels: "hebrew" });
    expect(plan.rtl).toBe(true);
    expect(plan.grid.flat().filter(Boolean)).toHaveLength(4);
    expect(plan.clues[0][0].coord).toMatch(/^[א-ה][1-5]$/);
  });

  it("reports a grid that is too small and an empty message", () => {
    expect(planMap({ message: "too long", rows: 2, cols: 2 }).problems[0].code).toBe("map-too-small");
    expect(planMap({ message: " " }).problems[0].code).toBe("no-message");
    expect(planMap({ message: "a", cols: 24, labels: "hebrew" }).problems[0].code).toBe("map-hebrew-cols");
  });
});
