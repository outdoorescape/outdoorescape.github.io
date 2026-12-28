import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { routeMapCard } from "./phone.js";

const points = [{ x: 0.1, y: 0.2 }, { x: 0.5, y: 0.5 }, { x: 0.8, y: 0.3 }];

describe("route map phone card", () => {
  it("shows the title, the map with its route from the page, and the note", () => {
    const card = routeMapCard({ points, title: "To the box", note: "Follow the red line." }, "he");
    expect(card).toEqual({ d: "ltr", b: [{ h: "To the box" }, { fig: "route" }, { p: "Follow the red line.", b: 1 }] });
  });

  it("falls back to the tool's default texts, right to left in Hebrew", () => {
    const card = routeMapCard({ points }, "he");
    expect(card.d).toBe("rtl");
    expect(card.b[0].h).toBe("המסלול");
    expect(card.b[2].p).toContain("✗");
    expect(routeMapCard({ points }, "en").b[0].h).toBe("The route");
  });

  it("leaves out an empty title or note", () => {
    expect(routeMapCard({ points, title: "", note: " " }, "en").b).toEqual([{ fig: "route" }]);
  });

  it("is null when the route is on its own film, or the map is cut", () => {
    expect(routeMapCard({ points, apart: true }, "en")).toBeNull();
    expect(routeMapCard({ points, rows: 2, cols: 2 }, "en")).toBeNull();
    expect(routeMapCard({ points, rows: 1, cols: 3 }, "en")).toBeNull();
    // No route of their own: the sample map's route, or none (then the page
    // has no drawing for the phone, and the game shows the page).
    expect(routeMapCard({}, "en").b).toContainEqual({ fig: "route" });
  });

  it("marks the map with its route on the puzzle page only", () => {
    const vue = readFileSync(new URL("./RouteMapTool.vue", import.meta.url), "utf8");
    expect(vue.match(/data-fig="points.length > 1 \? 'route' : null"/g)).toHaveLength(1);
    expect(vue.indexOf(':data-fig=')).toBeLessThan(vue.indexOf("film marks"));
  });

  it("falls back to the Spanish default texts, left to right", () => {
    const card = routeMapCard({ points }, "es");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("La ruta");
    expect(card.b[2].p).toContain("os espera la caja");
  });
});
