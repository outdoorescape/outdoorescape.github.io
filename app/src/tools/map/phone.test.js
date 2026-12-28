import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { mapCard } from "./phone.js";
import { planMap } from "./map.js";

const strip = (s) => s.replace(/[\u2066\u2069]/g, "");

describe("coordinate map phone card", () => {
  it("shows the map from the page, then a line of coordinates and boxes for each word", () => {
    const card = mapCard({ message: "Look by the well", title: "Treasure map", seed: 3 }, "he");
    expect(card.d).toBe("ltr");
    expect(card.b[0]).toEqual({ h: "Treasure map" });
    expect(card.b[1]).toEqual({ fig: "map" });
    expect(card.b[2]).toEqual({ h: "Coordinates" });
    const qs = card.b[3].q;
    expect(qs.map((q) => q.f[0])).toEqual([4, 2, 3, 4]);
    const plan = planMap({ message: "Look by the well", labels: "latin", seed: 3 });
    expect(strip(qs[0].x).split(/\s+/)).toEqual(plan.clues[0].map((l) => l.coord));
  });

  it("has no title heading when the page has none", () => {
    const card = mapCard({ message: "WELL" }, "en");
    expect(card.b[0]).toEqual({ fig: "map" });
  });

  it("reads right to left in Hebrew, with Hebrew column letters kept left to right", () => {
    const card = mapCard({}, "he");
    expect(card.d).toBe("rtl");
    expect(card.b.find((b) => b.h).h).toBe("קואורדינטות");
    const x = card.b.find((b) => b.q).q[0].x;
    expect(x).toMatch(/^\u2066[א-ת]\d+\u2069/);
  });

  it("never holds the message", () => {
    for (const [s, lang] of [[{ message: "SECRET CAVE" }, "en"], [{}, "he"], [{ message: "חפשו ליד הבאר", reuse: true }, "en"]]) {
      const json = JSON.stringify(mapCard(s, lang));
      for (const w of String(s.message ?? "חפשו ליד הבאר").split(" ")) expect(json).not.toContain(w);
    }
  });

  it("is null when the settings have errors", () => {
    expect(mapCard({ message: "" }, "en")).toBeNull();
    expect(mapCard({ message: "A LONG MESSAGE HERE", rows: 2, cols: 2 }, "en")).toBeNull();
    expect(mapCard({ message: "שלום", labels: "hebrew", cols: 26 }, "he")).toBeNull();
  });

  it("marks the map on the puzzle page only", () => {
    const vue = readFileSync(new URL("./MapTool.vue", import.meta.url), "utf8");
    expect(vue.match(/data-fig="map"/g)).toHaveLength(1);
    expect(vue.indexOf('data-fig="map"')).toBeLessThan(vue.indexOf('role="key"'));
  });

  it("gives a Spanish game a Spanish card, left to right, with Latin column letters", () => {
    const card = mapCard({}, "es");
    expect(card.d).toBe("ltr");
    expect(card.b.find((b) => b.h).h).toBe("Coordenadas");
    const qs = card.b.find((b) => b.q).q;
    expect(qs.map((q) => q.f[0])).toEqual([6, 5, 2, 4]); // Buscad junto al pozo
    expect(strip(qs[0].x)).toMatch(/^[A-H]\d/);
  });
});
