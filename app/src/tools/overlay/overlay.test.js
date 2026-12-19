import { describe, expect, it } from "vitest";
import { makeShares, mirror, sheetPath, stack } from "./overlay.js";

const bitmap = Array.from({ length: 12 }, (_, y) => Array.from({ length: 16 }, (_, x) => x > 3 && x < 9 && y > 2));
const block = (m, x, y) => m[2 * y][2 * x] + m[2 * y][2 * x + 1] + m[2 * y + 1][2 * x] + m[2 * y + 1][2 * x + 1];

describe("makeShares", () => {
  const { a, b } = makeShares(bitmap, 3);
  const both = stack(a, b);

  it("gives each sheet exactly two black squares per pixel, so alone it shows nothing", () => {
    for (let y = 0; y < 12; y++) {
      for (let x = 0; x < 16; x++) {
        expect(block(a, x, y)).toBe(2);
        expect(block(b, x, y)).toBe(2);
      }
    }
  });

  it("stacked, message pixels are fully black and the background half black", () => {
    for (let y = 0; y < 12; y++) {
      for (let x = 0; x < 16; x++) expect(block(both, x, y)).toBe(bitmap[y][x] ? 4 : 2);
    }
  });

  it("is repeatable for a seed", () => {
    expect(makeShares(bitmap, 3).a).toEqual(a);
    expect(makeShares(bitmap, 4).a).not.toEqual(a);
  });
});

describe("helpers", () => {
  it("mirrors rows", () => {
    expect([...mirror([Uint8Array.from([1, 0, 0])])[0]]).toEqual([0, 0, 1]);
  });

  it("merges runs of black squares into one rectangle", () => {
    expect(sheetPath([Uint8Array.from([1, 1, 0, 1])], 1)).toBe("M0.00 0.00h2.00v1.00h-2.00zM3.00 0.00h1.00v1.00h-1.00z");
  });
});
