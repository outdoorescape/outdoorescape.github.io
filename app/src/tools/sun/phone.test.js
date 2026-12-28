import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sunCard } from "./phone.js";
import { sunDefaults } from "./defaults.js";
import { tIn } from "../../i18n.js";

const clue = (time, bearing, distance, notes) => ({ time, mode: "bearing", bearing, distance, notes });
const en = {
  place: "29.79, 34.99",
  date: "2026-03-15",
  utcOffset: 2,
  stepCm: 70,
  clues: [clue("09:30", "320", "60", "to the lone tree"), clue("10:00", "45", "80", "to the red rock")],
};
const he = { ...en, clues: [clue("09:30", "320", "60", "עד העץ הבודד"), clue("10:00", "45", "80", "")] };

describe("sun phone card", () => {
  it("gives each clue its time, picture, way to walk, steps and notes", () => {
    const card = sunCard(en, "he");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Follow your shadow");
    expect(card.b.filter((b) => b.fig).map((b) => b.fig)).toEqual(["sun-1", "sun-2"]);
    expect(card.b[1].p).toMatch(/^Clue 1 · At .*09:30/);
    expect(card.b[3].p).toMatch(/^[A-Z].*(shadow|sun)/);
    expect(card.b.filter((b) => / steps$/.test(b.p || ""))).toHaveLength(2);
    expect(card.b.some((b) => b.p === "to the red rock")).toBe(true);
    expect(card.b.filter((b) => b.hr)).toHaveLength(1);
  });

  it("follows the page's options", () => {
    const card = sunCard({ ...en, showPicture: false, showSteps: false, showMetres: true, showWindow: true, title: "Desert walk" }, "en");
    expect(card.b[0].h).toBe("Desert walk");
    expect(card.b.some((b) => b.fig)).toBe(false);
    expect(card.b.some((b) => / metres$/.test(b.p || ""))).toBe(true);
    expect(card.b.some((b) => /steps/.test(b.p || ""))).toBe(false);
    expect(card.b.some((b) => /^Works between/.test(b.p || ""))).toBe(true);
  });

  it("reads right to left in Hebrew", () => {
    const card = sunCard(he, "en");
    expect(card.d).toBe("rtl");
    expect(card.b[0].h).toBe("כיוון לפי הצל");
    expect(card.b[1].p).toContain("רמז 1");
  });

  it("falls back to the tool's defaults", () => {
    const card = sunCard({ date: "2026-06-21" }, "he");
    expect(card.d).toBe("rtl");
    expect(card.b.filter((b) => b.fig)).toHaveLength(3);
  });

  it("speaks Spanish for the Spanish defaults", () => {
    const card = sunCard({ ...sunDefaults("es"), date: "2026-03-15", utcOffset: 2 }, "es");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Seguid vuestra sombra");
    expect(card.b[1].p).toMatch(/^Pista 1 · A las .*09:30/);
    expect(card.b[3].p).toMatch(/^(Caminad|Mirad|Dad) /);
    expect(card.b.filter((b) => / pasos$/.test(b.p || ""))).toHaveLength(3);
    expect(card.b.some((b) => b.p === "hasta el árbol solitario")).toBe(true);
  });

  it("dates the Spanish answer key in words", () => {
    expect(tIn("es", "sun.sheet.keyPlace", { pos: "1, 2", date: "\u20662026-12-27\u2069", offset: "+1" })).toBe(
      "Ubicación 1, 2 · fecha \u206627 de diciembre de 2026\u2069 · UTC +1",
    );
  });

  it("never holds the bearings or the sun's position", () => {
    const json = JSON.stringify(sunCard(en, "en"));
    expect(json).not.toMatch(/320|azimuth|altitude|°\s*$/);
    expect(json).not.toMatch(/"45"|\b45°/);
  });

  it("is null when the settings have errors", () => {
    expect(sunCard({ ...en, place: "nowhere" }, "en")).toBeNull();
    expect(sunCard({ ...en, clues: [] }, "en")).toBeNull();
    expect(sunCard({ ...en, clues: [clue("23:00", "10", "5", "")] }, "en")).toBeNull();
    expect(sunCard({ ...en, clues: [clue("10:00", "abc", "5", "")] }, "en")).toBeNull();
  });

  it("the printed card carries the drawing it names", () => {
    expect(readFileSync(new URL("./SunCard.vue", import.meta.url), "utf8")).toContain(':data-fig="`sun-${clue.n}`"');
  });
});
