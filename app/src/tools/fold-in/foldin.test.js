import { describe, expect, it } from "vitest";
import { detectScript, displayOrder, foldPrinted, planFoldIn, visualRows, wrapText } from "./foldin.js";

// Fold the printed page and read it back as text, in the page's direction.
const readFolded = (plan) =>
  foldPrinted(visualRows(plan), plan.strip, plan.rtl)
    .map((line) => displayOrder(line, plan.rtl).trim())
    .join(" ");

const COVER_EN = "Once upon a time in the desert there lived a camel who loved to count the stars every night.";
const COVER_HE = "פעם אחת במדבר הגדול חי גמל שאהב לספור את הכוכבים בכל לילה ולספר עליהם סיפורים לחברים.";

describe("planFoldIn", () => {
  it("joins the outer strips into the secret in English", () => {
    const plan = planFoldIn({ secret: "Look under the third rock", cover: COVER_EN, cols: 30, strip: 7 });
    expect(plan.problems.filter((p) => p.level !== "info")).toEqual([]);
    expect(plan.rows.every((r) => r.length === 30)).toBe(true);
    expect(readFolded(plan)).toBe("Look under the third rock");
    // The middle is cover text, not the secret.
    expect(plan.rows[0].slice(7, 23).map((c) => c.ch).join("")).toBe("Once upon a time");
  });

  it("joins the strips right to left in Hebrew", () => {
    const plan = planFoldIn({ secret: "המפתח מתחת לסלע הגדול", cover: COVER_HE, cols: 24, strip: 6 });
    expect(plan.rtl).toBe(true);
    expect(readFolded(plan)).toBe("המפתח מתחת לסלע הגדול");
    // The secret starts at the right edge of the printed first line.
    const printed = visualRows(plan)[0];
    expect(printed.slice(-5).reverse().join("")).toBe("המפתח");
    // Unfolded, a line reads (right to left) strip, cover text, strip.
    const line = [...printed].reverse().join("");
    expect(line.slice(6, 18)).toBe("פעם אחת במדב");
  });

  it("keeps numbers left to right inside Hebrew", () => {
    const plan = planFoldIn({ secret: "הקוד 4721", cover: COVER_HE, cols: 24, strip: 6 });
    const folded = foldPrinted(visualRows(plan), plan.strip, false)[0]; // as seen, left to right
    expect(folded).toContain("4721");
    expect(readFolded(plan)).toBe("הקוד 4721");
  });

  it("in letters mode fills whole lines and pads the last one", () => {
    const plan = planFoldIn({ secret: "Meet at noon", cover: COVER_EN, cols: 20, strip: 4, mode: "letters", seed: 3 });
    const folded = foldPrinted(visualRows(plan), plan.strip, false).join("");
    expect(folded.startsWith("MEETATNOON")).toBe(true);
    expect(folded).toHaveLength(16);
    expect(plan.problems.map((p) => p.code)).toContain("fold-padded");
    expect(visualRows(plan).flat().every((ch) => /\p{L}/u.test(ch))).toBe(true);
  });

  it("generates filler without a cover text, and warns when the cover repeats", () => {
    const gen = planFoldIn({ secret: "hello there friend", cover: "", cols: 24, strip: 6 });
    expect(gen.problems.map((p) => p.code)).toContain("fold-generated");
    expect(readFolded(gen)).toBe("hello there friend");
    const short = planFoldIn({ secret: "a long secret message for the fold", cover: "tiny", cols: 24, strip: 6 });
    expect(short.problems.map((p) => p.code)).toContain("fold-cover-short");
  });

  it("reports a secret that is too long, strips that are too wide and broken words", () => {
    expect(planFoldIn({ secret: "word ".repeat(80), cols: 24, strip: 6, maxRows: 5 }).problems[0].code).toBe("fold-too-long");
    expect(planFoldIn({ secret: "hi", cols: 20, strip: 9 }).problems[0].code).toBe("fold-strip-wide");
    const plan = planFoldIn({ secret: "extraordinarily", cols: 20, strip: 3 });
    expect(plan.problems.map((p) => p.code)).toContain("fold-word-broken");
    expect(readFolded(plan).replace(/ /g, "")).toBe("extraordinarily");
  });

  it("adds lines of cover text around the secret", () => {
    const plan = planFoldIn({ secret: "Look under the third rock", cover: COVER_EN.repeat(3), cols: 30, strip: 7, extraLines: 3 });
    expect(plan.rows).toHaveLength(5);
    expect(plan.firstSecret).toBe(2);
    const folded = foldPrinted(visualRows(plan), plan.strip, false);
    expect(folded.slice(2, 4).map((l) => l.trim()).join(" ")).toBe("Look under the third rock");
    expect(plan.rows[0].map((c) => c.ch).join("")).toBe("Once upon a time in the desert");
    expect(planFoldIn({ secret: "hi", cols: 30, extraLines: 9, maxRows: 4 }).rows).toHaveLength(4);
  });

  it("uses a quarter of the line for each strip by default", () => {
    expect(planFoldIn({ secret: "hi", cols: 32 }).strip).toBe(8);
  });
});

describe("Spanish", () => {
  const COVER_ES = "Por la mañana salimos temprano, antes de que el sol asomara por encima de los montes. El camino pasaba entre campos y huertos.";

  it("tells Spanish by its accents or by the studio's language", () => {
    expect(detectScript("La canción del niño")).toBe("es");
    expect(detectScript("La llave", "es")).toBe("es");
    expect(detectScript("The key")).toBe("en");
    expect(detectScript("המפתח", "es")).toBe("he");
  });

  it("folds a Spanish secret and fills with Spanish letters", () => {
    const plan = planFoldIn({ secret: "La llave espera bajo el banco verde junto al pozo", cover: COVER_ES, cols: 30, strip: 7, lang: "es" });
    expect(plan.script).toBe("es");
    expect(plan.rtl).toBe(false);
    expect(plan.problems.filter((p) => p.level === "error")).toEqual([]);
    expect(readFolded(plan)).toBe("La llave espera bajo el banco verde junto al pozo");
    const letters = planFoldIn({ secret: "Canción", cols: 20, strip: 4, mode: "letters", seed: 2, lang: "es" });
    const folded = foldPrinted(visualRows(letters), letters.strip, false).join("");
    expect(folded.startsWith("CANCIÓN")).toBe(true);
    expect([...folded.slice(7)].every((ch) => "ABCDEFGHIJLMNÑOPRSTUVZ".includes(ch))).toBe(true);
  });
});

describe("helpers", () => {
  it("wraps text and reverses only embedded runs", () => {
    expect(wrapText("one two three", 7).lines).toEqual(["one two", "three"]);
    expect(displayOrder("קוד 12-34 (א)", true)).toBe("קוד 43-21 )א(");
    expect(displayOrder(displayOrder("קוד 12-34", true), true)).toBe("קוד 12-34");
  });
});
