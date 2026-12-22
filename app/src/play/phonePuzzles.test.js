import { describe, expect, it } from "vitest";
import { overlayOf, overlaySize, packBits, scytaleOf, unpackBits, windStrip } from "./phonePuzzles.js";

describe("challenges handled on the phone", () => {
  it("packs a picture's bits and unpacks the same picture", () => {
    const rows = Array.from({ length: 7 }, (_, y) => Array.from({ length: 11 }, (_, x) => (x * y + x) % 3 === 0));
    const text = packBits(rows);
    expect(text).toMatch(/^11,7,[\w-]+$/);
    expect(unpackBits(text)).toEqual(rows);
    expect(unpackBits("bad")).toBeNull();
  });

  it("gives two transparencies the message's picture, drawn by the page", async () => {
    const raster = async (text, cols, rows) => Array.from({ length: rows }, (_, y) => Array.from({ length: cols }, (_, x) => x === y));
    const ov = await overlayOf({ type: "overlay" }, () => ({ message: "HELLO", phone: true }), raster);
    expect(unpackBits(ov.m)).toHaveLength(overlaySize("HELLO").rows);
    expect(await overlayOf({ type: "overlay" }, () => ({ message: "", phone: true }), raster)).toBeNull();
    expect(await overlayOf({ type: "overlay" }, () => ({ message: "HI", phone: true }), async () => { throw new Error("no canvas"); })).toBeNull();
    expect(await overlayOf({ type: "overlay" }, () => ({ message: "HELLO" }), raster)).toBeNull();
    expect(await overlayOf({ type: "wheel" }, () => ({ message: "HI" }), raster)).toBeNull();
  });

  it("makes a longer message a taller picture, not smaller letters", () => {
    const short = overlaySize("המפתח מתחת לספסל");
    const long = overlaySize("THE KEY IS UNDER THE BENCH BY THE OLD GATE");
    expect(short.cols).toBe(long.cols);
    expect(long.rows).toBeGreaterThan(short.rows);
    expect(overlaySize("SUPERCALIFRAGILISTIC").cols).toBeGreaterThan(short.cols);
  });

  it("winds the strip back into the message on a rod of the right size", () => {
    const st = { type: "scytale" };
    const sc = scytaleOf(st, () => ({ message: "MEETATTHEOLDOAKTREE", perTurnAuto: false, lettersPerTurn: 4, phone: true }));
    expect(sc.r).toBe(0);
    expect(sc.s).not.toContain("MEET");
    const rows = windStrip(sc.s, 4).map((r) => r.join(""));
    expect(rows.join("").startsWith("MEETATTHEOLDOAKTREE")).toBe(true);
    // A rod of the wrong size reads nothing.
    expect(windStrip(sc.s, 3).map((r) => r.join("")).join("")).not.toContain("MEET");
    expect(scytaleOf(st, () => ({ message: "", phone: true }))).toBeNull();
    // Not chosen for the phone: the printed strip.
    expect(scytaleOf(st, () => ({ message: "MEETATTHEOLDOAKTREE" }))).toBeNull();
  });
});
