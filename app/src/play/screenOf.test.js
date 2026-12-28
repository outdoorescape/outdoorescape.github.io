import { describe, it, expect } from "vitest";
import { screenOf } from "./gamelink.js";
import { pentominoOf } from "./phonePuzzles.js";
import { planPentomino } from "../tools/pentomino/pentomino.js";
import { withDefaults } from "../tools/toolDefaults.js";

const of = (type, settings, lang = "en") => () => withDefaults(type, settings, lang);

describe("what a station shows on the screen", () => {
  it("gives the pentomino board when the screen version is chosen, never its filling or code", async () => {
    const s = { code: "472", pieces: 5, seed: 1, phone: true };
    const { pt } = await screenOf({ type: "pentomino" }, of("pentomino", s));
    const plan = planPentomino(s);
    expect(pt.c).toEqual(plan.cells);
    expect(pt.m).toEqual(plan.marks.map((m) => [m.r, m.c, m.n]));
    expect(pt.p.map(([name]) => name)).toEqual(plan.pieces.map((p) => p.name));
    expect(JSON.stringify(pt)).not.toContain("472");
  });

  it("gives nothing without the choice, so the phone shows the pages", async () => {
    expect(await screenOf({ type: "pentomino" }, of("pentomino", { phone: false }))).toEqual({});
    expect(pentominoOf({ type: "pentomino" }, () => ({ phone: false }))).toBeNull();
  });

  it("gives the wheel to turn, the strip to wind and a card, each its own way", async () => {
    expect(Object.keys(await screenOf({ type: "wheel" }, of("wheel", { phone: true })))).toEqual(["cw"]);
    expect(Object.keys(await screenOf({ type: "scytale" }, of("scytale", { phone: true })))).toEqual(["sc"]);
    expect(Object.keys(await screenOf({ type: "bulls" }, of("bulls", { phone: true })))).toEqual(["pc"]);
  });

  it("gives no card whose drawings are missing", async () => {
    // The nonogram's grid needs the browser's fonts; the chess board is a drawing from the page.
    expect(await screenOf({ type: "chess" }, of("chess", { phone: true }), { sheets: [] })).toEqual({});
  });
});
