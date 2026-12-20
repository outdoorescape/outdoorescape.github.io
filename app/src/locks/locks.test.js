import { describe, expect, it } from "vitest";
import { checkCode, sameCode, symbols } from "./locks.js";

describe("locks", () => {
  it("reads directional codes in any notation", () => {
    expect(symbols("UDLR", "directions")).toEqual(["↑", "↓", "←", "→"]);
    expect(symbols("↑ ↑ →", "directions")).toEqual(["↑", "↑", "→"]);
    expect(sameCode("U,U,R", "↑↑→", "directions")).toBe(true);
  });

  it("accepts codes that fit", () => {
    expect(checkCode("4955", "digits", 4)).toEqual([]);
    expect(checkCode("acacia", "letters", 6)).toEqual([]);
    expect(checkCode("UDLRUD", "directions", "")).toEqual([]);
    expect(checkCode("", "digits", 4)).toEqual([]);
    expect(checkCode("anything", "key", "")).toEqual([]);
  });

  it("flags codes that don't fit", () => {
    expect(checkCode("49A5", "digits", 4)).toEqual([{ code: "lock-bad-digits", chars: "A" }]);
    expect(checkCode("495", "digits", 4)).toEqual([{ code: "lock-length", got: 3, want: 4 }]);
    expect(checkCode("UDX", "directions", "")[0].code).toBe("lock-bad-directions");
    expect(checkCode("1123", "keypad", 4)).toEqual([{ code: "lock-keypad-repeat" }]);
    expect(checkCode("ab1", "letters", "")[0]).toMatchObject({ code: "lock-bad-letters", chars: "1" });
  });
});

describe("compass lock", () => {
  it("reads directions as names or arrows, in any case and spacing", async () => {
    const { symbols, checkCode, sameCode } = await import("./locks.js");
    expect(symbols("N, se w-NW", "compass")).toEqual(["↑", "↘", "←", "↖"]);
    expect(symbols("NNE", "compass")).toEqual(["↑", "↗"]); // two-letter directions first
    expect(sameCode("N SE", "↑↘", "compass")).toBe(true);
    expect(checkCode("N SE W", "compass", 3)).toEqual([]);
    expect(checkCode("N X", "compass", "")[0]).toMatchObject({ code: "lock-bad-compass", chars: "X" });
    expect(checkCode("N", "compass", 2)[0].code).toBe("lock-length");
  });
});
