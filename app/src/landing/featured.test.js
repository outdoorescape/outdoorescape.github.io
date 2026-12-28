import { describe, expect, it } from "vitest";
import { noteIn, pickFeatured } from "./featured.js";

describe("featured games", () => {
  const games = [{ slug: "a", title: "A" }, { slug: "b", title: "B" }, { slug: "c", title: "C" }];
  it("keeps the chosen order and notes, and skips games no longer published", () => {
    const picked = pickFeatured([{ slug: "c", note: { he: "שלנו" } }, "gone", "a"], games);
    expect(picked.map((g) => g.slug)).toEqual(["c", "a"]);
    expect(picked[0].note.he).toBe("שלנו");
    expect(picked[1].note).toBe(null);
  });
  it("copes with broken files", () => {
    expect(pickFeatured(null, games)).toEqual([]);
    expect(pickFeatured(["a"], { nope: 1 })).toEqual([]);
    expect(pickFeatured([{}, 3, "b"], games).map((g) => g.slug)).toEqual(["b"]);
  });
  it("shows a note in the reader's language, else English, and Hebrew only to Hebrew readers", () => {
    const g = { note: { he: "שלנו", en: "Ours" }, lead: "Lead" };
    expect(noteIn(g, "es")).toBe("Ours");
    expect(noteIn({ note: { he: "שלנו", en: "Ours", es: "Nuestro" } }, "es")).toBe("Nuestro");
    expect(noteIn(g, "he")).toBe("שלנו");
    expect(noteIn({ note: { en: "Ours" } }, "he")).toBe("Ours");
    expect(noteIn({ note: { he: "שלנו" } }, "es")).toBe("שלנו");
    expect(noteIn({ lead: "Lead" }, "es")).toBe("Lead");
  });
});
