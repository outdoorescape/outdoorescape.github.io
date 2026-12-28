import { describe, expect, it } from "vitest";
import { bestPassage, cleanExtract, findPassages, gridCheck } from "./wikiText.js";
import { creditOf, frameGeometry, prepare } from "./grille.js";
import { DEFAULTS } from "./defaults.js";

const paras = DEFAULTS.cover.split("\n\n");
const settings = { ...DEFAULTS, mode: "grid" };

describe("a cover text from Wikipedia", () => {
  it("cleans an article: no vowel marks, brackets, headings or short lines", () => {
    const raw = "מִדְבָּר (ברבים: מדבריות) הוא אזור נרחב[1] שכמות המשקעים בו קטנה מאוד, ולכן התנאים בו קשים לצמחים ולבעלי חיים רבים.\n\n== היסטוריה ==\nקצר מדי.\nרשימה של דברים בלי נקודה בסוף שהיא ארוכה מספיק כדי לעבור את הסף של שמונים תווים";
    expect(cleanExtract(raw)).toEqual(["מדבר הוא אזור נרחב שכמות המשקעים בו קטנה מאוד, ולכן התנאים בו קשים לצמחים ולבעלי חיים רבים."]);
  });

  it("finds the shortest run that fits the message cleanly, trimmed by sentences", async () => {
    const best = await bestPassage(paras, settings);
    expect(best).not.toBeNull();
    expect(gridCheck(settings, best.text)).toBe(best.seed);
    expect(best.seed).toBeGreaterThan(0);
    expect(best.letters).toBeLessThanOrEqual([...DEFAULTS.cover].filter((c) => /\p{L}|\p{N}/u.test(c)).length);
    expect(await bestPassage(paras, { ...settings, secret: "זזזזזזזזזזזזזזזזזזזזזזזזזזזזזזזזזזזזזזז" })).toBeNull();
    // The tool's own check (flowing text, measured in the page) has the last word.
    const asked = [];
    const picky = await bestPassage(paras, settings, { check: (c) => (asked.push(c), asked.length > 1 ? 3 : 0) });
    expect(picky.seed).toBe(3);
    expect(asked.length).toBeGreaterThan(1);
  });

  it("asks Wikipedia only about the topic, never the message", async () => {
    const asked = [];
    const fake = async (url) => {
      asked.push(decodeURIComponent(url));
      const u = new URL(url);
      const body = u.searchParams.get("list") === "search"
        ? { query: { search: [{ title: "בקעת תמנע" }, { title: "ריק" }] } }
        : { query: { pages: { 1: { extract: u.searchParams.get("titles") === "ריק" ? "" : paras.join("\n") } } } };
      return { ok: true, json: async () => body };
    };
    const { titles, passages } = await findPassages("תמנע", settings, { fetch: fake });
    expect(titles).toEqual(["בקעת תמנע", "ריק"]);
    expect(passages).toHaveLength(1);
    expect(passages[0]).toMatchObject({ title: "בקעת תמנע", lang: "he" });
    expect(asked[0]).toContain("he.wikipedia.org");
    for (const url of asked) expect(url).not.toContain(DEFAULTS.secret);
  });

  it("looks in the Spanish Wikipedia for a Spanish message", async () => {
    const asked = [];
    const fake = async (url) => {
      asked.push(url);
      return { ok: true, json: async () => ({ query: { search: [] } }) };
    };
    await findPassages("Timna", { ...settings, secret: "La llave está bajo la seta" }, { fetch: fake, ui: "en" });
    expect(asked[0]).toContain("es.wikipedia.org");
    asked.length = 0;
    await findPassages("Timna", { ...settings, secret: "Under the rock" }, { fetch: fake, ui: "es" });
    expect(asked[0]).toContain("es.wikipedia.org");
    asked.length = 0;
    await findPassages("Timna", { ...settings, secret: "Under the rock" }, { fetch: fake, ui: "en" });
    expect(asked[0]).toContain("en.wikipedia.org");
  });

  it("leaves room under the text for the source line, when it's printed", () => {
    expect(creditOf({ source: { title: "מדבר" } })).toBe("מדבר");
    expect(creditOf({ source: { title: "מדבר" }, credit: false })).toBe("");
    expect(creditOf({ source: null })).toBe("");
    const plain = frameGeometry("A4", false), credited = frameGeometry("A4", false, true);
    expect(credited.gridH).toBeLessThan(plain.gridH);
    expect(prepare({ ...DEFAULTS, source: { title: "x" } }).geo.gridH).toBe(credited.gridH - (plain.gridH - prepare(DEFAULTS).geo.gridH));
  });
});
