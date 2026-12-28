import { describe, expect, it } from "vitest";
import { buildGrille, makeNormalizer, touchingIds, revealOrder, visualColumns, wrapParagraph, PAPER } from "./grille.js";
import { DEFAULTS, defaultsFor } from "./defaults.js";

function revealed(result) {
  return result.solution.map((c) => c.char).join("");
}

function noTouching(solution) {
  for (let i = 0; i < solution.length; i++) {
    for (let j = i + 1; j < solution.length; j++) {
      const a = solution[i];
      const b = solution[j];
      if (Math.abs(a.row - b.row) <= 1 && Math.abs(a.col - b.col) <= 1) return false;
    }
  }
  return true;
}

describe("wrapParagraph", () => {
  it("keeps lines within the column count and hard-breaks long words", () => {
    const lines = wrapParagraph("אבגדהוזחטיכלמנ קצר", 5);
    for (const l of lines) expect([...l].length).toBeLessThanOrEqual(5);
    expect(lines.join("")).toBe("אבגדהוזחטיכלמנקצר");
  });
});

describe("buildGrille", () => {
  for (const paper of Object.keys(PAPER)) {
    it(`reveals the secret in reading order on ${paper}`, () => {
      const r = buildGrille({ ...DEFAULTS, paper });
      expect(r.problems.filter((p) => p.level === "error")).toEqual([]);
      const norm = makeNormalizer(DEFAULTS);
      const want = revealOrder(DEFAULTS.secret, true).map(norm).join("");
      expect([...revealed(r)].map(norm).join("")).toBe(want);
      for (let i = 1; i < r.solution.length; i++) {
        expect(r.solution[i].id).toBeGreaterThan(r.solution[i - 1].id);
      }
      expect(noTouching(r.solution)).toBe(true);
      expect(r.layout.fits).toBe(true);
    });
  }

  it("gives different arrangements for different seeds", () => {
    const a = buildGrille({ ...DEFAULTS, seed: 1 }).solution.map((c) => c.id);
    const b = buildGrille({ ...DEFAULTS, seed: 2 }).solution.map((c) => c.id);
    expect(a).not.toEqual(b);
  });

  it("reports characters the text does not have", () => {
    const r = buildGrille({ ...DEFAULTS, secret: "שלום xyz" });
    const p = r.problems.find((x) => x.code === "missing-chars");
    expect(p).toBeTruthy();
    expect(p.missing.map((m) => m.ch).sort()).toEqual(["x", "y", "z"]);
    expect(r.solution).toEqual([]);
  });

  it("reports letters that exist but not in the needed order", () => {
    const r = buildGrille({ ...DEFAULTS, cover: "אב גד", secret: "דא" });
    expect(r.problems.map((p) => p.code)).toContain("wrong-order");
  });

  it("treats final letters as regular ones only when asked", () => {
    const cover = "שלום רב לכם";
    expect(buildGrille({ ...DEFAULTS, cover, secret: "ם", finals: true }).solution).toHaveLength(1);
    expect(buildGrille({ ...DEFAULTS, cover: "מים", secret: "ןן", finals: false }).problems[0].code).toBe(
      "missing-chars",
    );
  });

  it("reports text that does not fit the page", () => {
    const cover = Array(40).fill(DEFAULTS.cover).join("\n\n");
    const r = buildGrille({ ...DEFAULTS, cover, paper: "A6" });
    expect(r.problems.map((p) => p.code)).toContain("too-long");
  });

  it("warns when the text is barely longer than the secret", () => {
    const r = buildGrille({ ...DEFAULTS, cover: "אבגד הוזח טיכל מנסע", secret: "אהט" });
    expect(r.problems.map((p) => p.code)).toContain("dense");
  });

  it("requires both texts", () => {
    expect(buildGrille({ ...DEFAULTS, cover: " " }).problems[0].code).toBe("no-cover");
    expect(buildGrille({ ...DEFAULTS, secret: " " }).problems[0].code).toBe("no-secret");
  });
});

describe("visualColumns", () => {
  it("mirrors numbers inside Hebrew so they read left to right", () => {
    const chars = [..."כ-61 קמ"];
    const cols = visualColumns(chars, true);
    // "6" and "1" swap places; everything else keeps its column.
    expect(cols).toEqual([0, 1, 3, 2, 4, 5, 6]);
  });

  it("keeps a decimal point inside the number", () => {
    expect(visualColumns([..."א 3.14"], true)).toEqual([0, 1, 5, 4, 3, 2]);
  });

  it("mirrors Hebrew inside English text", () => {
    expect(visualColumns([..."go שלום!"], false)).toEqual([0, 1, 2, 6, 5, 4, 3, 7]);
  });
});

describe("numbers in a Hebrew secret", () => {
  // A player reads the windows right to left and writes each letter down the
  // same way, so on paper the digits must come out as the number in the secret.
  const cover = Array(6).fill("אבג דהו זחט 13 יכל מנס 31 עפצ קרש 2026 תאב גדה וזח טיכ למנ").join(" ");

  it("orders the secret as the player meets it on the page", () => {
    expect(revealOrder("א 13", true)).toEqual(["א", "3", "1"]);
    expect(revealOrder("שנה 2026!", true)).toEqual(["ש", "נ", "ה", "6", "2", "0", "2", "!"]);
    expect(revealOrder("go 13", false)).toEqual(["g", "o", "1", "3"]);
  });

  for (const spread of [true, false]) {
    it(`puts the 1 to the left of the 3 for "13" (spread ${spread})`, () => {
      const r = buildGrille({ cover, secret: "א 13", paper: "A4", spread });
      expect(r.problems.filter((p) => p.level === "error")).toEqual([]);
      const [, three, one] = r.solution;
      expect([three.char, one.char]).toEqual(["3", "1"]);
      // Read in order: same line further left, or a later line.
      expect(one.row > three.row || (one.row === three.row && one.x < three.x)).toBe(true);
    });
  }

  it("lists the windows in reading order: top to bottom, right to left", () => {
    const r = buildGrille({ cover, secret: "אב 2026 גד", paper: "A5" });
    for (let i = 1; i < r.solution.length; i++) {
      const a = r.solution[i - 1];
      const b = r.solution[i];
      expect(b.row > a.row || (b.row === a.row && b.x < a.x)).toBe(true);
    }
  });
});

describe("windows that can't be kept apart", () => {
  const secret = "המפתח נמצא מתחת לסלע הפטרייה ליד השביל הכחול שמוביל אל הקשתות";
  const base = { ...DEFAULTS, mode: "grid", secret };

  it("says how many touch and how long a text would keep them apart", () => {
    const r = buildGrille({ ...base, cover: Array(4).fill(secret).join(" ") });
    const p = r.problems.find((x) => x.code === "adjacent");
    expect(p.count).toBeGreaterThan(0);
    expect(p.count).toBeLessThanOrEqual(r.solution.length);
    expect(p.need).toBe(r.solution.length * 10);
    expect(p.have).toBe(r.layout.cells.length);
  });

  it("names the windows that touch, to ring them on screen", () => {
    const r = buildGrille({ ...base, cover: Array(4).fill(secret).join(" ") });
    const ids = touchingIds(r.solution, r.layout);
    expect(ids.size).toBe(r.problems.find((x) => x.code === "adjacent").count);
    const known = new Set(r.solution.map((c) => c.id));
    for (const id of ids) expect(known.has(id)).toBe(true);
    const fine = buildGrille(DEFAULTS);
    expect(touchingIds(fine.solution, fine.layout).size).toBe(0);
  });

  it("warns when the text holds the message itself, and not otherwise", () => {
    const copied = buildGrille({ ...base, cover: `${DEFAULTS.cover} ${secret.replace(/ם/g, "מ")}` });
    expect(copied.problems.map((x) => x.code)).toContain("cover-has-secret");
    expect(buildGrille(DEFAULTS).problems.map((x) => x.code)).not.toContain("cover-has-secret");
  });
});

describe("Spanish", () => {
  it("builds the Spanish sample with no errors or warnings beyond the English one's", () => {
    const es = defaultsFor("es");
    expect(es.secret).toMatch(/está/);
    const r = buildGrille(es);
    expect(r.problems.filter((p) => p.level === "error")).toEqual([]);
    const enCodes = buildGrille(defaultsFor("en")).problems.map((p) => p.code);
    for (const p of r.problems) expect(enCodes).toContain(p.code);
    expect(r.layout.fits).toBe(true);
    expect(noTouching(r.solution)).toBe(true);
  });

  it("matches accented letters to their base letter, and keeps Ñ apart", () => {
    const norm = makeNormalizer({});
    expect(norm("á")).toBe("a");
    expect(norm("Ü")).toBe("u");
    expect(norm("Ñ")).toBe("ñ");
    expect(norm("ñ")).not.toBe("n");
    expect(buildGrille({ ...DEFAULTS, cover: "Una canción de cuna antigua y bella", secret: "cancion" }).problems.filter((p) => p.level === "error")).toEqual([]);
    expect(buildGrille({ ...DEFAULTS, cover: "Una nana dulce", secret: "ñ" }).problems.map((p) => p.code)).toContain("missing-chars");
  });
});
