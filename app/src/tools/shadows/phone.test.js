import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { shadowsCard } from "./phone.js";

describe("shadows phone card", () => {
  it("shows the shadow, what to do, then the pictures to choose from", () => {
    const card = shadowsCard({ answer: "shoe", seed: 2 }, "en");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Whose shadow?");
    expect(card.b[1]).toEqual({ fig: "shadow" });
    expect(card.b[2].p).toContain("Circle it!");
    expect(card.b[3]).toEqual({ fig: "choices" });
  });

  it("reads right to left in Hebrew, from the tool's defaults", () => {
    const card = shadowsCard({}, "he");
    expect(card.d).toBe("rtl");
    expect(card.b[0].h).toBe("של מי הצל?");
    expect(card.b[2].p).toContain("סמנו בעיגול");
  });

  it("keeps the organiser's title", () => {
    expect(shadowsCard({ title: "Who's there?" }, "en").b[0].h).toBe("Who's there?");
  });

  it("never names the answer", () => {
    for (const lang of ["en", "he"]) expect(JSON.stringify(shadowsCard({ answer: "shoe" }, lang))).not.toMatch(/shoe|👟|נעל/i);
  });

  it("is null without an answer picture", () => {
    expect(shadowsCard({ answer: "" }, "en")).toBeNull();
    expect(shadowsCard({ answer: "no-such-thing" }, "en")).toBeNull();
  });

  it("marks the drawings on the puzzle page only", () => {
    const vue = readFileSync(new URL("./ShadowsTool.vue", import.meta.url), "utf8");
    expect(vue).toContain(`:data-fig="role === 'puzzle' ? 'shadow' : undefined"`);
    expect(vue).toContain(`:data-fig="role === 'puzzle' ? 'choices' : undefined"`);
  });
});
