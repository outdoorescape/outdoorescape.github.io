import { describe, expect, it } from "vitest";
import { ALPHABETS, alphabetOf, foldAccents } from "./alphabets.js";
import { sheetLang } from "./i18n.js";

describe("alphabets", () => {
  it("has Spanish with its Ñ after N", () => {
    expect([...ALPHABETS.es]).toHaveLength(27);
    expect(ALPHABETS.es.indexOf("Ñ")).toBe(ALPHABETS.es.indexOf("N") + 1);
    expect(alphabetOf("fr")).toBe(ALPHABETS.en);
  });

  it("takes accents off Latin letters but keeps Ñ, and leaves Hebrew alone", () => {
    expect(foldAccents("Canción ÑANDÚ pingüino")).toBe("Cancion ÑANDU pinguino");
    expect(foldAccents("año")).toBe("año");
    expect(foldAccents("שָׁלוֹם")).toBe("שָׁלוֹם");
  });
});

describe("the language of a page's text", () => {
  it("tells Hebrew, Spanish and English apart", () => {
    expect(sheetLang("המפתח מתחת לסלע", "en")).toBe("he");
    expect(sheetLang("¿Dónde está la llave?", "en")).toBe("es");
    expect(sheetLang("The key is under the rock", "he")).toBe("en");
    expect(sheetLang("La llave bajo la roca", "es")).toBe("es");
    expect(sheetLang("", "es")).toBe("es");
    expect(sheetLang("123", "he")).toBe("he");
  });
});
