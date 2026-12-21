import { describe, expect, it } from "vitest";
import { inlineFonts, keepFace } from "./capture.js";

const ok = (bytes) => ({ ok: true, arrayBuffer: async () => new Uint8Array(bytes).buffer });
const face = (subset) =>
  `@font-face { font-family: "Heebo"; font-weight: 400; src: url("./files/heebo-${subset}-400-normal.woff2") format("woff2"), url("./files/heebo-${subset}-400-normal.woff") format("woff"); }`;

describe("sheet fonts", () => {
  it("keeps only the Hebrew and Latin faces", () => {
    expect(keepFace(face("hebrew"))).toBe(true);
    expect(keepFace(face("latin"))).toBe(true);
    expect(keepFace(face("latin-ext"))).toBe(false);
    expect(keepFace(face("cyrillic"))).toBe(false);
  });

  it("puts the woff2 file inside as a data: address, found from the stylesheet's own address", async () => {
    const asked = [];
    const get = async (href) => (asked.push(href), ok([1, 2, 3]));
    const out = await inlineFonts(face("hebrew"), "https://site.example/assets/studio.css", get);
    expect(asked).toEqual(["https://site.example/assets/files/heebo-hebrew-400-normal.woff2"]);
    expect(out).toContain('src: url("data:font/woff2;base64,AQID") format("woff2")');
    expect(out).not.toContain(".woff");
    expect(out).toContain("font-weight: 400");
  });

  it("leaves the face as it is when the file can't be had", async () => {
    const rule = face("latin").replace("heebo", "missing");
    expect(await inlineFonts(rule, "https://site.example/a.css", async () => ({ ok: false }))).toBe(rule);
  });
});
