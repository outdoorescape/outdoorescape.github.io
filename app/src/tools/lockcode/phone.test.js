import { describe, expect, it } from "vitest";
import { convert } from "./lockcode.js";
import { lockCodeCard } from "./phone.js";

const en = { answer: "SPRING", method: "keypad", gematriaBy: "word", digits: "", instructions: "", blanks: true, card: true };
const he = { ...en, answer: "מעיין" };

describe("lock code phone card", () => {
  it("shows the keypad, and boxes for the answer and the code", () => {
    const card = lockCodeCard(en, "he");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Open the lock");
    expect(card.b[1].p).toContain("key it is on");
    const pad = card.b.find((b) => b.t).t;
    expect(pad.r[0]).toEqual(["1", "2 ABC", "3 DEF"]);
    expect(pad.r).toHaveLength(4);
    expect(card.b.filter((b) => b.fill)).toEqual([
      { fill: "The answer", f: [6] },
      { fill: "The code", f: [6], ltr: 1 },
    ]);
  });

  it("follows the answer's language, with 1 on the left of the keypad", () => {
    const card = lockCodeCard(he, "en");
    expect(card.d).toBe("rtl");
    expect(card.b.find((b) => b.t).t.r[0]).toEqual(["3 אבג", "2 דהו", "1"]);
  });

  it("gives each letter its value, and leaves out what isn't ticked", () => {
    const card = lockCodeCard({ ...he, answer: "עין גדי", method: "gematria", blanks: false, instructions: "חשבו!" }, "he");
    expect(card.b[1].p).toBe("חשבו!");
    const cells = card.b.find((b) => b.t).t.r.flat();
    expect(cells).toHaveLength(22);
    expect(cells).toContain("ת = 400");
    expect(card.b.filter((b) => b.fill)).toHaveLength(1);
    expect(lockCodeCard({ ...en, method: "position", card: false }, "en").b.some((b) => b.t)).toBe(false);
    // A letter lock's boxes read in the answer's direction.
    expect(lockCodeCard({ ...he, method: "letters" }, "he").b.at(-1).ltr).toBeUndefined();
  });

  it("shows Spanish phone keys and the 27-letter alphabet for a Spanish answer", () => {
    const card = lockCodeCard({ ...en, answer: "MONTAÑA" }, "es");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Abrid el candado");
    expect(card.b.find((b) => b.t).t.r[1]).toContain("6 MNÑO");
    const pos = lockCodeCard({ ...en, answer: "MONTAÑA", method: "position" }, "es");
    const cells = pos.b.find((b) => b.t).t.r.flat();
    expect(cells).toHaveLength(27);
    expect(cells).toContain("Ñ = 15");
  });

  it("never holds the answer or the code", () => {
    for (const s of [en, he, { ...en, method: "position" }, { ...en, answer: "DEAD SEA", method: "digit" }, { ...he, method: "gematria", gematriaBy: "all" }]) {
      const json = JSON.stringify(lockCodeCard(s, "en"));
      const { code } = convert(s.answer, s);
      expect(json).not.toContain(code);
      s.answer.split(" ").forEach((w) => expect(json).not.toContain(w));
    }
  });

  it("is null when the settings have errors", () => {
    expect(lockCodeCard({ ...en, answer: "" }, "en")).toBeNull();
    expect(lockCodeCard({ ...en, method: "gematria" }, "en")).toBeNull();
    expect(lockCodeCard({}, "en")).toBeNull();
  });
});
