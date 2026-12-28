import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { matchstickCard } from "./phone.js";

describe("matchstick phone card", () => {
  it("shows each equation's drawing with what to do, then boxes for the code", () => {
    const card = matchstickCard({ code: "472", kind: "move", seed: 1 }, "en");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Matchstick equations");
    expect(card.b.filter((b) => b.fig).map((b) => b.fig)).toEqual(["eq-1", "eq-2", "eq-3"]);
    expect(card.b.find((b) => b.p?.startsWith("1."))?.p).toContain("Move one match");
    expect(card.b.filter((b) => b.hr)).toHaveLength(2);
    expect(card.b.at(-1)).toEqual({ fill: "The code:", f: [3], ltr: 1 });
  });

  it("falls back to the tool's defaults", () => {
    const card = matchstickCard({}, "en");
    expect(card.b.filter((b) => b.fig)).toHaveLength(3);
  });

  it("names each card's own kind in a mix", () => {
    const card = matchstickCard({ code: "1234567890", kind: "mix", seed: 3 }, "en");
    const asks = card.b.filter((b) => /^\d+\. /.test(b.p || "")).map((b) => b.p.replace(/^\d+\. /, ""));
    expect(asks).toHaveLength(10);
    asks.forEach((a) => expect(a).toMatch(/one match/));
  });

  it("reads right to left in Hebrew", () => {
    const card = matchstickCard({ code: "58" }, "he");
    expect(card.d).toBe("rtl");
    expect(card.b[0].h).toBe("משוואות גפרורים");
    expect(card.b.at(-1).fill).toBe("הקוד:");
  });

  it("speaks Spanish left to right in Spanish", () => {
    const card = matchstickCard({ code: "47", kind: "move" }, "es");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Ecuaciones con cerillas");
    expect(card.b[2].p).toBe("1. Moved una cerilla para que la ecuación sea correcta");
  });

  it("never holds the code", () => {
    const json = JSON.stringify(matchstickCard({ code: "907315" }, "en"));
    expect(json).not.toMatch(/907315|9073|7315/);
    expect(json).not.toMatch(/\d ?[+−=] ?\d/); // no equation, fixed or not
  });

  it("is null when the settings have errors", () => {
    expect(matchstickCard({ code: "" }, "en")).toBeNull();
    expect(matchstickCard({ code: "abc" }, "en")).toBeNull();
    expect(matchstickCard({ code: "1234567890123" }, "en")).toBeNull();
  });

  it("the printed puzzle page carries the drawings it names", () => {
    const vue = readFileSync(new URL("./MatchstickTool.vue", import.meta.url), "utf8");
    const puzzle = vue.slice(0, vue.indexOf('role="key"'));
    expect(puzzle).toContain(':data-fig="`eq-${c.n}`"');
    expect(vue.slice(vue.indexOf('role="key"'))).not.toContain("data-fig");
  });
});
