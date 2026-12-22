import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pictureDiffCard } from "./phone.js";

describe("picture diff phone card", () => {
  it("stacks the two pictures, then asks what's missing", () => {
    const card = pictureDiffCard({ answer: "bed", seed: 3 }, "en");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("What's missing?");
    expect(card.b.filter((b) => b.fig).map((b) => b.fig)).toEqual(["pic-1", "pic-2"]);
    expect(card.b.at(-1).p).toContain("not in picture 2");
  });

  it("asks what's new when something is added", () => {
    const card = pictureDiffCard({ mode: "extra" }, "en");
    expect(card.b[0].h).toBe("What's new?");
    expect(card.b.at(-1).p).toContain("wasn't in picture 1");
  });

  it("reads right to left in Hebrew, from the tool's defaults", () => {
    const card = pictureDiffCard({}, "he");
    expect(card.d).toBe("rtl");
    expect(card.b[0].h).toBe("מה חסר?");
    expect(card.b.at(-1).p).toContain("חסר בתמונה 2");
  });

  it("keeps the organiser's title", () => {
    expect(pictureDiffCard({ title: "Look closely" }, "en").b[0].h).toBe("Look closely");
  });

  it("never names the answer", () => {
    for (const lang of ["en", "he"]) {
      const json = JSON.stringify(pictureDiffCard({ answer: "bed" }, lang));
      expect(json).not.toMatch(/bed|🛏|מיטה/i);
    }
  });

  it("is null without an answer picture", () => {
    expect(pictureDiffCard({ answer: "" }, "en")).toBeNull();
    expect(pictureDiffCard({ answer: "no-such-thing" }, "en")).toBeNull();
  });

  it("marks the pictures on the puzzle page only", () => {
    const vue = readFileSync(new URL("./PictureDiffTool.vue", import.meta.url), "utf8");
    expect(vue.match(/data-fig/g)).toHaveLength(2); // the comment, and the puzzle page's scene
    expect(vue).toContain(':data-fig="`pic-${sc.k + 1}`"');
    expect(vue.split('role="key"')[1]).not.toContain("data-fig");
  });
});
