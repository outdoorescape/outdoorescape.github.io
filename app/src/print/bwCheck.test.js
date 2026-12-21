import { describe, expect, it } from "vitest";
import { bwProblems, contrast, luminance, parseColour } from "./bwCheck.js";

describe("coloured cards in black and white", () => {
  it("reads the colours the browser works out", () => {
    expect(parseColour("rgb(158, 59, 24)")).toEqual([158, 59, 24]);
    expect(parseColour("rgba(0, 0, 0, 0.5)")).toEqual([0, 0, 0]);
    expect(parseColour("color(srgb 1 0.5 0)")).toEqual([255, 127.5, 0]);
    expect(parseColour("transparent")).toBeNull();
  });

  it("measures lightness as a printer's grey", () => {
    expect(luminance([0, 0, 0])).toBe(0);
    expect(luminance([255, 255, 255])).toBe(1);
    expect(contrast([0, 0, 0], [255, 255, 255])).toBe(21);
  });

  it("finds what would fade on paper", () => {
    const fine = { accent: [158, 59, 24], muted: [107, 87, 76], pill: [30, 107, 104], boardLight: [240, 217, 181], boardDark: [181, 136, 99] };
    expect(bwProblems(fine)).toEqual([]);
    // Pale yellow headings, a light pill, and board squares of one lightness (red and green).
    const faint = { accent: [240, 220, 120], muted: [107, 87, 76], pill: [200, 200, 160], boardLight: [200, 110, 110], boardDark: [90, 150, 90] };
    expect(bwProblems(faint)).toEqual(["accent", "pill", "board"]);
  });
});
