import { describe, expect, it } from "vitest";
import { GRILLE, STAGES, TEXT } from "./messages.js";

describe("the home page's text", () => {
  it("has every text in Spanish, of the same kind as in English", () => {
    const kinds = (o) => Object.entries(o).map(([k, v]) => `${k}:${typeof v}`).sort();
    expect(kinds(TEXT.es)).toEqual(kinds(TEXT.en));
    expect(kinds(TEXT.he)).toEqual(kinds(TEXT.en));
    expect(TEXT.es.featuredStations(1)).toBe("1 prueba");
    expect(TEXT.es.featuredStations(4)).toBe("4 pruebas");
    expect(STAGES.es.map((s) => Object.keys(s))).toEqual(STAGES.en.map((s) => Object.keys(s)));
  });
  it("hides a message under the grille's windows in every language", () => {
    const read = (g) => g.open.map((i) => g.text[i]).join("");
    expect(read(GRILLE.en)).toBe("CLIMB!");
    expect(read(GRILLE.es)).toBe("SUBID!");
    expect(GRILLE.es.text).toHaveLength(GRILLE.en.text.length);
  });
});
