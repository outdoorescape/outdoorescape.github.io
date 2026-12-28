import { describe, expect, it } from "vitest";
import { WORDS } from "./words.js";

// Every key, nested ones as "a.b", with what kind of value it holds.
function shape(obj, at = "") {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" && !Array.isArray(v) ? shape(v, `${at}${k}.`) : [`${at}${k}:${Array.isArray(v) ? `array${v.length}` : typeof v === "function" ? `fn${v.length}` : typeof v}`],
  );
}

describe("the phone game's words", () => {
  it("has every word in Spanish, of the same kind as in English", () => {
    expect(shape(WORDS.es).sort()).toEqual(shape(WORDS.en).sort());
    expect(shape(WORDS.he).sort()).toEqual(shape(WORDS.en).sort());
  });
  it("speaks Spanish, not English, and counts in Spanish", () => {
    const es = WORDS.es;
    expect(es.station(2)).toBe("Prueba 2");
    expect(es.progress(1, 4)).toBe("1 de 4 pruebas");
    expect(es.hintIn(1)).toMatch(/un minuto/);
    expect(es.hintIn(5)).toMatch(/5 minutos/);
    expect(es.metres(2500)).toBe("2,5 km");
    expect(es.keysFor([3])).toMatch(/¡Guardadla!/);
    expect(es.keysFor([3, 4])).toMatch(/3, 4/);
    const same = shape(WORDS.en)
      .map((k) => k.split(":")[0])
      .filter((k) => {
        const get = (o) => k.split(".").reduce((x, p) => x?.[p], o);
        const [a, b] = [get(WORDS.es), get(WORDS.en)];
        return typeof a === "string" && a === b;
      });
    // Only words that are the same in both languages.
    expect(same.sort()).toEqual(["arrow", "morse.medium"]);
  });
});
