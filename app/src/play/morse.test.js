import { describe, expect, it } from "vitest";
import { morseFlasher } from "./morse.js";

describe("flashing Morse", () => {
  it("times dots, dashes and the gaps between signals, letters and words", () => {
    const { timeline } = morseFlasher();
    // "AE" "T": .-  .  /  -
    expect(timeline([[".-", "."], ["-"]])).toEqual([
      [true, 1], [false, 1], [true, 3], // A
      [false, 3], [true, 1], // E
      [false, 7], [true, 3], // T
      [false, 10], // before it starts again
    ]);
  });

  it("is whole on its own, so its source can go into a published page", () => {
    const again = new Function(`return (${morseFlasher.toString()})();`)();
    expect(again.timeline([["..."]])).toHaveLength(6);
  });
});
