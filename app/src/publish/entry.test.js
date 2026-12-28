import { describe, expect, it } from "vitest";
import { gameEntry, shortLead } from "./entry.js";

describe("a game's listing", () => {
  it("summarises the page and the stations without secrets", () => {
    const e = gameEntry({
      name: "Ramon",
      page: { title: "Ramon crater", lang: "en", lead: "A walk on the rim.\n\nSecond paragraph.", passphrase: "x" },
      stations: [
        { type: "word-search", answer: "SPRING", code: "1234" },
        { type: "lock-code", lockType: "directions", icon: "🧭" },
        { type: "word-search", lockDigits: "4" },
      ],
    });
    expect(e).toMatchObject({ title: "Ramon crater", lang: "en", lead: "A walk on the rim.", stations: 3, organisers: true, locks: ["directions", "digits"] });
    expect(e.kinds.map((k) => k.id)).toEqual(["word-search", "lock-code"]);
    expect(e.kinds[0]).toHaveProperty("he");
    expect(e.kinds[0]).toHaveProperty("es", "Sopa de letras con mensaje");
    expect(e.icons[1]).toBe("🧭");
    expect(JSON.stringify(e)).not.toMatch(/SPRING|1234|"x"/);
  });

  it("tells the gallery where, with what phone checks, and how hard", () => {
    const outdoor = gameEntry({ page: {}, stations: [{ type: "codes", lockType: "gps" }, { type: "knight", lockType: "compass" }, { type: "crossword" }] });
    expect(outdoor).toMatchObject({ where: "outdoor", phone: ["gps", "compass"], locks: [] });
    expect(outdoor.level).toBeGreaterThanOrEqual(1);
    const home = gameEntry({ page: { where: "indoor" }, stations: [{ type: "crossword" }] });
    expect(home).toMatchObject({ where: "indoor", phone: [] });
    expect(gameEntry({ page: { where: "moon" }, stations: [] })).toMatchObject({ where: "", level: 0 });
  });

  it("cuts a long lead at a word", () => {
    const lead = shortLead("word ".repeat(100) + "\n\nmore", 50);
    expect(lead.length).toBeLessThanOrEqual(51);
    expect(lead.endsWith("word…")).toBe(true);
    expect(shortLead("see https://x.org now")).toBe("see now");
  });
});
