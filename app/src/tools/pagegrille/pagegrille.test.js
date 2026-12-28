import { describe, expect, it } from "vitest";
import { fold, homography, mapPoint, messageLetters, orderCorners, paperFor, pickLetters, readingOrder, readScale, warp, windowOf } from "./pagegrille.js";

// A line of text as symbols, each letter 3 mm wide, laid out right to left
// (Hebrew) or left to right, one line every 6 mm.
function lineOf(text, line, rtl = true, width = 100) {
  return [...text].map((t, i) => ({ t, x: rtl ? width - (i + 1) * 3 : i * 3, y: line * 6, w: 2.5, h: 3, line, c: 90 }));
}

describe("straightening the photo", () => {
  it("orders four corners whichever way they were clicked", () => {
    const [tl, tr, br, bl] = orderCorners([{ x: 90, y: 95 }, { x: 10, y: 5 }, { x: 5, y: 90 }, { x: 95, y: 10 }]);
    expect([tl, tr, br, bl]).toEqual([{ x: 10, y: 5 }, { x: 95, y: 10 }, { x: 90, y: 95 }, { x: 5, y: 90 }]);
  });
  it("maps a tilted quad onto a rectangle, corner to corner", () => {
    const quad = [{ x: 12, y: 8 }, { x: 205, y: 20 }, { x: 190, y: 300 }, { x: 4, y: 280 }];
    const rect = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 150 }, { x: 0, y: 150 }];
    const H = homography(quad, rect);
    quad.forEach((p, i) => {
      const q = mapPoint(H, p.x, p.y);
      expect(q.x).toBeCloseTo(rect[i].x, 6);
      expect(q.y).toBeCloseTo(rect[i].y, 6);
    });
  });
  it("straightens pixels: a square's own corners give the same picture", () => {
    const W = 4;
    const data = new Uint8ClampedArray(W * W * 4);
    for (let i = 0; i < W * W; i++) data.set([i * 10, 0, 0, 255], i * 4);
    const out = warp({ data, width: W, height: W }, [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: W }, { x: 0, y: W }], W, W);
    expect(Array.from(out.filter((_, i) => i % 4 === 0))).toEqual(Array.from({ length: W * W }, (_, i) => i * 10));
  });
  it("keeps the straightened page to a readable number of pixels", () => {
    expect(readScale(80, 120)).toBe(12);
    expect(readScale(280, 400) * 280 * readScale(280, 400) * 400).toBeLessThanOrEqual(3.2e6 + 1);
  });
});

describe("picking the message's letters from the page", () => {
  it("folds final letters and case", () => {
    expect(fold("ם")).toBe("מ");
    expect(fold("ם", { finals: false })).toBe("ם");
    expect(fold("A")).toBe("a");
    expect(messageLetters("שלום, עולם!")).toEqual([..."שלומעולמ"]);
  });
  it("reads lines from the top and Hebrew from the right", () => {
    const symbols = [...lineOf("גד", 1), ...lineOf("אב", 0)];
    expect(readingOrder(symbols).map((s) => s.t).join("")).toBe("אבגד");
    const en = [...lineOf("cd", 1, false), ...lineOf("ab", 0, false)];
    expect(readingOrder(en, { rtl: false }).map((s) => s.t).join("")).toBe("abcd");
  });
  it("leaves out what isn't a letter and what was read with little confidence", () => {
    const symbols = [...lineOf("א,ב", 0), { t: "ג", x: 0, y: 0, w: 2, h: 3, line: 0, c: 30 }];
    expect(readingOrder(symbols).map((s) => s.t).join("")).toBe("אב");
  });
  it("picks the letters in order, spread through the page", () => {
    const page = readingOrder([...lineOf("שלוםאבגדהוזחטשלוםאבגדהוזחטשלום", 0), ...lineOf("אבגדהוזחטשלוםאבגדהוזחטמ", 1)]);
    const { picks, missing } = pickLetters(page, "שלום");
    expect(missing).toEqual([]);
    expect(picks.map((s) => s.t).join("")).toBe("שלום");
    const at = picks.map((p) => page.indexOf(p));
    expect([...at].sort((a, b) => a - b)).toEqual(at); // in reading order
    expect(at[3] - at[0]).toBeGreaterThan(page.length / 2); // spread, not bunched at the start
  });
  it("says which letters the page can't give", () => {
    const page = readingOrder(lineOf("אבגד", 0));
    expect(pickLetters(page, "דא").missing).toHaveLength(1);
    expect(pickLetters(page, "דא").picks).toHaveLength(1);
  });
  it("never spreads a letter past the last place it could come from", () => {
    // The only כ is early: spreading evenly would pass it by.
    const page = readingOrder([...lineOf("שלכוםאבגדהוזחטשלוםאבגדהוזחטשלום", 0), ...lineOf("אבגדהוזחטשלוםאבגדהוזחטמ", 1)]);
    const { picks, missing } = pickLetters(page, "שלכם");
    expect(missing).toEqual([]);
    expect(picks.map((s) => s.t).join("")).toBe("שלכם");
  });
  it("skips a misread letter and takes another", () => {
    const page = readingOrder(lineOf("אבאב", 0));
    const first = pickLetters(page, "א", { spread: false }).picks[0];
    const again = pickLetters(page, "א", { spread: false, skip: [first.id] }).picks[0];
    expect(again.id).not.toBe(first.id);
    expect(again.t).toBe("א");
  });
  it("gives a different choice of windows for another seed", () => {
    const page = readingOrder([...lineOf("אבגדאבגדאבגדאבגדאבגד", 0), ...lineOf("אבגדאבגדאבגדאבגדאבגד", 1)]);
    const a = pickLetters(page, "אבג", { seed: 1 }).picks.map((s) => s.id);
    const b = pickLetters(page, "אבג", { seed: 4 }).picks.map((s) => s.id);
    expect(a).not.toEqual(b);
  });
});

describe("the card", () => {
  it("puts a window a little larger than its letter", () => {
    expect(windowOf({ x: 10, y: 20, w: 3, h: 4 }, 0.5)).toEqual({ x: 9.5, y: 19.5, w: 4, h: 5 });
  });
  it("prints on the smallest paper that holds the text block at true size", () => {
    expect(paperFor(60, 80)).toMatchObject({ paper: "A6", landscape: false });
    expect(paperFor(120, 60)).toMatchObject({ paper: "A6", landscape: true });
    expect(paperFor(120, 150)).toMatchObject({ paper: "A5" });
    expect(paperFor(170, 240)).toMatchObject({ paper: "A4", landscape: false });
    expect(paperFor(300, 400)).toBe(null);
  });
});

describe("Spanish pages", () => {
  it("matches accented letters to their base letter, and keeps Ñ apart", () => {
    expect(fold("Á")).toBe("a");
    expect(fold("ü")).toBe("u");
    expect(fold("Ñ")).toBe("ñ");
    expect(messageLetters("Bajo el sofá").join("")).toBe("bajoelsofa");
  });

  it("reads a Spanish page with the Spanish letters", async () => {
    const { OCR_LANGS } = await import("./read.js");
    expect(OCR_LANGS.es).toContain("spa");
    expect(OCR_LANGS.he).toEqual(["heb", "eng"]);
  });
});
