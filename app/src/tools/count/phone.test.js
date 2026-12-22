import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { countCard } from "./phone.js";

describe("count phone card", () => {
  it("shows the picture and a box under each thing, in the lock's order", () => {
    const card = countCard({ code: "374", set: "animals", seed: 2 }, "en");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Count and open");
    expect(card.b[1].p).toContain("in each box");
    expect(card.b[2]).toEqual({ fig: "pic" });
    const g = card.b.find((b) => b.g);
    expect(g.g).toEqual([["?", "?", "?"]]);
    expect(g.top).toHaveLength(3);
    expect(g.ltr).toBe(1);
    expect(g.num).toBe(1);
  });

  it("falls back to the tool's defaults, and reads right to left in Hebrew", () => {
    const card = countCard({ level: "hard" }, "he");
    expect(card.d).toBe("rtl");
    expect(card.b[0].h).toBe("סופרים ופותחים");
    expect(card.b[1].p).toContain("את השאר לא סופרים");
    expect(card.b.find((b) => b.g).g[0]).toHaveLength(3);
  });

  it("keeps the organiser's title", () => {
    expect(countCard({ title: " Fruit bowl " }, "en").b[0].h).toBe("Fruit bowl");
  });

  it("never holds the code", () => {
    const json = JSON.stringify(countCard({ code: "975" }, "en"));
    expect(json).not.toMatch(/9|7|5/);
  });

  it("is null when the code can't be used", () => {
    for (const code of ["", "12a", "105", "1234567"]) expect(countCard({ code }, "en")).toBeNull();
  });

  it("marks the picture on the puzzle page only", () => {
    const vue = readFileSync(new URL("./CountTool.vue", import.meta.url), "utf8");
    expect(vue.match(/:data-fig="role === 'puzzle' \? 'pic' : undefined"/g)).toHaveLength(2);
  });
});
