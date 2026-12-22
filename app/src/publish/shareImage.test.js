import { describe, expect, it } from "vitest";
import { fitTitle, wrapText } from "./shareImage.js";

// Every character 10 px wide at size 10, scaled with the size.
const measure = (s) => s.length * 10;
const measureAt = (s, size) => s.length * size;

describe("the share picture's text", () => {
  it("breaks words into lines that fit", () => {
    expect(wrapText("one two three four", 100, measure)).toEqual(["one two", "three four"]);
    expect(wrapText("one two three four", 90, measure)).toEqual(["one two", "three", "four"]);
  });

  it("ends a text that runs on with an ellipsis", () => {
    const lines = wrapText("aa bb cc dd ee ff gg hh", 50, measure, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith("…")).toBe(true);
    expect(measure(lines[1])).toBeLessThanOrEqual(50);
  });

  it("keeps a long word on its own line", () => {
    expect(wrapText("supercalifragilistic", 50, measure)).toEqual(["supercalifragilistic"]);
  });

  it("makes a title as large as fits", () => {
    expect(fitTitle("short", 1000, measureAt).size).toBe(84);
    const long = fitTitle("a long title with many words in it to wrap", 700, measureAt);
    expect(long.size).toBeLessThan(84);
    expect(long.lines.length).toBeLessThanOrEqual(3);
  });

  it("uses fewer lines when the room is low", () => {
    const got = fitTitle("a long title with many words in it to wrap", 700, measureAt, { height: 120 });
    expect(got.lines.length * got.size * 1.12).toBeLessThanOrEqual(120 + got.size * 1.12);
    expect(got.lines.length).toBeLessThanOrEqual(2);
  });
});
