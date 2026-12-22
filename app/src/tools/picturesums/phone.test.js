import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { planPictureSums } from "./picturesums.js";
import { pictureSumsCard } from "./phone.js";

describe("picture sums phone card", () => {
  it("shows the sums from the page and the code's pictures over boxes", () => {
    const s = { code: "4724", level: "medium", set: "desert", seed: 2 };
    const plan = planPictureSums(s);
    const card = pictureSumsCard(s, "en");
    expect(card.d).toBe("ltr");
    expect(card.b[0].p).toContain("digit from 0 to 9");
    expect(card.b[1]).toEqual({ fig: "sums" });
    expect(card.b[2]).toEqual({ p: "The code:", b: 1 });
    const g = card.b[3];
    expect(g.ltr).toBe(1);
    expect(g.g[0]).toEqual(plan.codeRow.map((i) => plan.pictures[i]));
    expect(g.g[0][0]).toBe(g.g[0][3]); // the same digit, the same picture
    expect(g.g[1]).toEqual(["?", "?", "?", "?"]);
  });

  it("defaults as the tool does, with the title as a heading", () => {
    const card = pictureSumsCard({ title: "Fruit market" }, "en");
    expect(card.b[0]).toEqual({ h: "Fruit market" });
    expect(card.b.find((b) => b.g).g[1]).toHaveLength(3);
  });

  it("reads right to left in Hebrew", () => {
    const card = pictureSumsCard({ code: "58" }, "he");
    expect(card.d).toBe("rtl");
    expect(card.b[0].p).toContain("ספרה");
    expect(card.b).toContainEqual({ p: "הקוד:", b: 1 });
  });

  it("never holds the code or a picture's value", () => {
    for (const code of ["472", "9081", "35"]) {
      const card = pictureSumsCard({ code, level: "hard" }, "en");
      expect(JSON.stringify(card)).not.toContain("=");
      // Only the instruction has digits ("0 to 9").
      const texts = card.b.slice(1).flatMap((b) => [b.p, ...(b.g || []).flat()]).filter(Boolean);
      expect(texts.join(" ")).not.toMatch(/\d/);
    }
  });

  it("is null when the settings have errors", () => {
    expect(pictureSumsCard({ code: "" }, "en")).toBeNull();
    expect(pictureSumsCard({ code: "123456789" }, "en")).toBeNull();
  });

  it("the printed puzzle page marks the sums", () => {
    const vue = readFileSync(new URL("./PictureSumsTool.vue", import.meta.url), "utf8");
    expect(vue.match(/data-fig="sums"/g)).toHaveLength(1);
    expect(vue).toContain('<div class="sums" dir="ltr" data-fig="sums"');
  });
});
