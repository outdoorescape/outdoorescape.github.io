import { describe, expect, it } from "vitest";
import { routeCard } from "./phone.js";
import { routeDefaults } from "./defaults.js";

const legs = [
  { from: "Car park", to: "Turtle rock", mode: "coords", fromCoord: "29.78700, 34.99020", toCoord: "29.78812, 34.98935", notes: "Follow the blue-marked trail.", hidden: [], clues: {} },
  { from: "", to: "Acacia tree", mode: "coords", fromCoord: "", toCoord: "29.78890, 34.99110", notes: "", hidden: [4, 11], clues: { 4: "first digit of station 2's lock code" } },
  { from: "", to: "The cache", mode: "manual", bearing: "200", distance: "60", notes: "Look for a cairn.", hidden: [], clues: {} },
];

describe("route phone card", () => {
  it("lays out every leg, a line between them", () => {
    const card = routeCard({ legs, stepCm: 70, declination: 4.5 }, "en");
    expect(card.d).toBe("ltr");
    expect(card.b.filter((b) => b.hr)).toHaveLength(2);
    expect(card.b[0].h).toBe("Route card · Leg 1");
    expect(card.b[1]).toEqual({ p: "Car park → Turtle rock", b: 1 });
    expect(card.b.some((b) => b.p === "Turtle rock → Acacia tree")).toBe(true);
    const third = card.b.slice(card.b.findLastIndex((b) => b.hr));
    expect(third.some((b) => b.p?.includes("196°") && b.p.startsWith("Bearing (magnetic)"))).toBe(true);
    expect(third.some((b) => b.p === "Distance: 86 steps · 60 m")).toBe(true);
    expect(third.some((b) => b.c != null)).toBe(false); // entered by hand: no coordinates
  });

  it("hides the chosen digits behind letters, never the digits themselves", () => {
    const card = routeCard({ legs, stepCm: 70, declination: 4.5 }, "en");
    const coords = card.b.filter((b) => b.c != null).map((b) => b.c);
    expect(coords).toEqual(["29.78812, 34.98935", "29.78A90, 34.99B10"]);
    expect(JSON.stringify(card)).not.toContain("29.78890");
    expect(card.b.find((b) => b.l).l).toEqual(["A = first digit of station 2's lock code", "B = ________"]);
  });

  it("follows Hebrew names, minutes on two lines", () => {
    const he = legs.map((l, i) => ({ ...l, from: i ? "" : "החניון", to: ["סלע הצב", "עץ השיטה", "המטמון"][i], notes: "" }));
    const card = routeCard({ legs: he, coordFormat: "dm", bearingKind: "true", showPacing: false }, "en");
    expect(card.d).toBe("rtl");
    expect(card.b[0].h).toBe("כרטיס ניווט · מקטע 1");
    expect(card.b.find((b) => b.c != null).c).toBe("N 29°47.287'\nE 034°59.361'");
    expect(card.b.some((b) => b.p?.startsWith("אזימוט (צפון אמיתי)"))).toBe(true);
    expect(card.b.some((b) => b.p?.startsWith("צעדים"))).toBe(false);
  });

  it("makes no card on bad legs, or when only the drawn rose gives the bearing", () => {
    expect(routeCard({ legs: [] }, "en")).toBeNull();
    expect(routeCard({ legs: [{ ...legs[0], toCoord: "nowhere" }] }, "en")).toBeNull();
    expect(routeCard({ legs, showBearing: false }, "en")).toBeNull();
    expect(routeCard({ legs, showBearing: false, showRose: false }, "en")).not.toBeNull();
  });

  it("prints the Spanish sample in Spanish, left to right, with the dial's letters", () => {
    const card = routeCard(routeDefaults("es"), "es");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Tarjeta de ruta · Tramo 1");
    expect(card.b[1]).toEqual({ p: "Aparcamiento → Roca tortuga", b: 1 });
    // Leg 3: 200° true, 196° magnetic: SSO in Spanish, SSW on the compass.
    const third = card.b.slice(card.b.findLastIndex((b) => b.hr));
    expect(third.some((b) => b.p?.startsWith("Rumbo (magnético)") && b.p.includes("SSO · SSW"))).toBe(true);
    expect(third.some((b) => b.p === "Distancia: 86 pasos · 60 m")).toBe(true);
  });
});
