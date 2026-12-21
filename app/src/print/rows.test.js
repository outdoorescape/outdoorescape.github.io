import { describe, expect, it } from "vitest";
import { joinRows, markRow, messageWords, rowBreaks } from "./rows.js";

describe("rows typed with Enter", () => {
  it("marks the words that start a new row", () => {
    expect(messageWords("look under\nthe  rock\n\n\nnow")).toEqual([
      { text: "look", br: false },
      { text: "under", br: false },
      { text: "the", br: true },
      { text: "rock", br: false },
      { text: "now", br: true }, // empty lines don't add rows
    ]);
    expect(messageWords("  one line  ").map((w) => w.br)).toEqual([false, false]);
  });

  it("keeps a coded word a plain list, and joins words back with their rows", () => {
    const words = [markRow(["a"], false), markRow(["b"], true), markRow(["c"], false)];
    expect(words[1]).toEqual(["b"]);
    expect(Object.keys(words[1])).toEqual(["0"]);
    expect(rowBreaks(words)).toBe(1);
    expect(joinRows(words, (w) => w.join(""))).toBe("a\nb c");
  });
});
