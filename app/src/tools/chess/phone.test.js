import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chessCard } from "./phone.js";

const figs = (card) => card.b.filter((b) => b.fig).map((b) => b.fig);

describe("chess phone card", () => {
  it("shows each board on its own, with a box on the landscape card (the defaults)", () => {
    const card = chessCard({}, "en");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Mate in one");
    expect(figs(card)).toEqual(["board-1", "board-2", "board-3"]);
    expect(card.b.filter((b) => b.hr)).toHaveLength(2);
    const fills = card.b.filter((b) => b.fill != null);
    expect(fills).toHaveLength(3);
    expect(fills[1]).toEqual({ fill: expect.stringContaining("digit 2 of 3"), f: [1] });
    expect(card.b.filter((b) => b.p === "White to move: give mate in one!" && b.b)).toHaveLength(3);
  });

  it("has no boxes on a portrait page, as on the paper", () => {
    const card = chessCard({ message: "c", by: "file", landscape: false }, "en");
    expect(figs(card)).toEqual(["board-1"]);
    expect(card.b.some((b) => b.fill != null)).toBe(false);
    expect(card.b.some((b) => b.p?.includes("is the code"))).toBe(true);
  });

  it("puts all boards on one page with their captions", () => {
    const card = chessCard({ message: "1728", layout: "one" }, "en");
    expect(figs(card)).toEqual(["board-1", "board-2", "board-3", "board-4"]);
    expect(card.b.some((b) => b.hr)).toBe(false);
    expect(card.b.some((b) => b.p === "Board 4: digit 4")).toBe(true);
  });

  it("reads right to left in Hebrew", () => {
    const card = chessCard({ message: "51" }, "he");
    expect(card.d).toBe("rtl");
    expect(card.b[0].h).toBe("מט במסע אחד");
  });

  it("stops at eight boards", () => {
    expect(figs(chessCard({ message: "1234567812" }, "en"))).toHaveLength(8);
  });

  it("never holds the code", () => {
    for (const lang of ["en", "he"]) {
      expect(JSON.stringify(chessCard({ message: "4357" }, lang))).not.toContain("4357");
      expect(JSON.stringify(chessCard({ message: "hgfe", by: "file", layout: "one" }, lang))).not.toContain("hgfe");
    }
  });

  it("is null when the code is bad", () => {
    expect(chessCard({ message: "" }, "en")).toBeNull();
    expect(chessCard({ message: "49" }, "en")).toBeNull();
    expect(chessCard({ message: "abc" }, "en")).toBeNull();
    expect(chessCard({ message: "12", by: "file" }, "en")).toBeNull();
  });

  it("references boards the printed puzzle pages mark", () => {
    const vue = readFileSync(new URL("./ChessTool.vue", import.meta.url), "utf8");
    expect(vue.match(/:data-fig="`board-\$\{b\.i \+ 1\}`"/g)).toHaveLength(3);
    // The answer key's boards (with the move drawn) are not marked.
    expect(vue).not.toMatch(/:move="b\.mates\[0\]"[^>]*data-fig/);
  });

  it("speaks Spanish to the players, left to right", () => {
    const card = chessCard({}, "es");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Mate en una");
    expect(card.b.some((b) => b.p === "Juegan las blancas: ¡dad mate en una jugada!")).toBe(true);
  });
});
