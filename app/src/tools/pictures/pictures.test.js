import { describe, expect, it } from "vitest";
import { PICTURES, goodOutline, pictureById, pictureFor, picturesFor } from "./pictures.js";
import { PLACES } from "../../events/quick.js";

describe("pictures of places", () => {
  it("finds the picture a place names, past Hebrew's joined little words", () => {
    expect(pictureFor("מתחת לכרית בסלון").id).toBe("sofa");
    expect(pictureFor("מאחורי הווילון").id).toBe("window");
    expect(pictureFor("במגירת הגרביים").id).toBe("socks");
    expect(pictureFor("Under the bed").id).toBe("bed");
    expect(pictureFor("In the shoe cupboard").id).toBe("shoe");
  });
  it("doesn't take one word for another inside it", () => {
    // עציץ (a plant pot) holds עץ (a tree), but is no tree.
    expect(pictureFor("ליד העציץ").id).toBe("plant");
    expect(pictureFor("בתוך המקרר")).toBeNull();
  });
  it("has a picture for most of the suggested places", () => {
    for (const lang of ["he", "en"])
      for (const where of ["home", "garden", "park"]) {
        const list = PLACES[lang][where];
        const found = list.filter((p) => pictureFor(p));
        expect(found.length / list.length).toBeGreaterThan(0.6);
      }
  });
  it("puts the setting's own pictures first, and every picture once", () => {
    const home = picturesFor("home");
    expect(home[0].where).toBe("home");
    expect(picturesFor("park")[0].where).toBe("out");
    expect(new Set(home.map((p) => p.id)).size).toBe(PICTURES.length);
  });
});

describe("goodOutline", () => {
  it("knows which drawings a dot to dot can show", () => {
    expect(goodOutline(pictureById("tree"))).toBe(true);
    expect(goodOutline(pictureById("bike"))).toBe(false);
    expect(goodOutline(null)).toBe(false);
  });
});
