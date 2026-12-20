import { describe, expect, it } from "vitest";
import { convert, GEMATRIA, lettersOf } from "./lockcode.js";

describe("lock code", () => {
  it("has the standard gematria values", () => {
    expect(GEMATRIA["א"]).toBe(1);
    expect(GEMATRIA["י"]).toBe(10);
    expect(GEMATRIA["כ"]).toBe(20);
    expect(GEMATRIA["צ"]).toBe(90);
    expect(GEMATRIA["ק"]).toBe(100);
    expect(GEMATRIA["ת"]).toBe(400);
  });

  it("sums gematria by word and in all, with final letters", () => {
    expect(convert("שלום", { method: "gematria" }).code).toBe("376");
    expect(convert("חי", { method: "gematria" }).code).toBe("18");
    expect(convert("חי חי", { method: "gematria", gematriaBy: "all" }).code).toBe("36");
    expect(convert("חי חי", { method: "gematria" }).code).toBe("1818");
    expect(convert("שלום עולם", { method: "gematria" }).steps.map((x) => x.part)).toEqual(["שלום", "עולם"]);
  });

  it("refuses gematria for English", () => {
    expect(convert("CAMEL", { method: "gematria" }).problems[0].code).toBe("lc-gematria-he");
  });

  it("uses phone keypads in both languages", () => {
    expect(convert("sand", { method: "keypad" }).code).toBe("7263");
    expect(convert("חול", { method: "keypad" }).code).toBe("625");
  });

  it("gives alphabet positions and single digits", () => {
    expect(convert("CAT", { method: "position" }).code).toBe("3120");
    expect(convert("CAT", { method: "digit" }).code).toBe("312");
    expect(convert("תמר", { method: "position" }).code).toBe("221320");
    expect(convert("תמר", { method: "digit" }).code).toBe("442");
  });

  it("counts word lengths and passes letters through", () => {
    expect(convert("the red rock", { method: "lengths" }).code).toBe("334");
    expect(convert("Rock!", { method: "letters" }).code).toBe("ROCK");
    expect(lettersOf("שָׁלוֹם, עולם").map((w) => w.join(""))).toEqual(["שלומ", "עולמ"]);
  });

  it("warns when the code doesn't fit the lock", () => {
    const r = convert("sand", { method: "keypad", digits: 3 });
    expect(r.problems).toEqual([{ level: "warning", code: "lc-length", got: 4, want: 3 }]);
    expect(convert("", {}).problems[0].level).toBe("error");
  });
});
