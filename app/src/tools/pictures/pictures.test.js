import { describe, expect, it } from "vitest";
import { PICTURES, pictureById, pictureFor, picturesFor } from "./pictures.js";
import { PLACES } from "../../events/quick.js";

describe("pictures of places", () => {
  it("finds the picture a place names, past Hebrew's joined little words", () => {
    expect(pictureFor("מתחת לכרית בסלון").id).toBe("sofa");
    expect(pictureFor("מאחורי הווילון").id).toBe("window");
    expect(pictureFor("במגירת הגרביים").id).toBe("socks");
    expect(pictureFor("Under the bed").id).toBe("bed");
    expect(pictureFor("In the shoe cupboard").id).toBe("shoe");
  });
  it("finds the picture a Spanish place names, with or without accents", () => {
    expect(pictureFor("Debajo del cojín del sofá")?.id).toBe("sofa");
    expect(pictureFor("debajo del cojin")?.id).toBe("sofa");
    expect(pictureFor("Junto al banco del parque")?.id).toBe("chair");
    expect(pictureFor("¿Detrás de los árboles?")?.id).toBe("tree");
    expect(pictureFor("Dentro de los zapatos")?.id).toBe("shoe");
    for (const p of PICTURES) expect(p.es, p.id).toBeTruthy();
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
