import { describe, expect, it } from "vitest";
import { acrosticCard } from "./phone.js";

const en = {
  message: "SPRING",
  heading: "A letter from the ranger",
  text: "Someone who reached this far has walked a long way.\nPlease rest a moment in the shade.\nRemember what you saw on the trail,\nIt may matter more than you think.\nNot every secret hides in the sand;\nGo back to the start and read again.",
  mode: "lines",
  hint: "gentle",
};
const he = {
  message: "מעיין",
  heading: "מכתב מהשומר",
  text: "מי שמגיע עד לכאן כבר עבר דרך ארוכה.\nעוד מעט תגלו למה כדאי היה.\nיש כאן סוד ששמור כבר שנים,\nילדים ומבוגרים חיפשו אותו.\nנסו לקרוא שוב, הפעם מההתחלה.",
};

describe("acrostic on the phone", () => {
  it("gives the letter line by line, with the hint", () => {
    const card = acrosticCard(en, "en");
    expect(card.d).toBe("ltr");
    expect(card.b[0]).toEqual({ h: "A letter from the ranger" });
    expect(card.b.slice(1, 7).map((b) => b.p)).toEqual(en.text.split("\n"));
    expect(card.b.at(-1).p).toBe("Sometimes the beginning says it all.");
  });

  it("never carries the message", () => {
    expect(JSON.stringify(acrosticCard(en, "en"))).not.toMatch(/spring/i);
    expect(JSON.stringify(acrosticCard(he, "he"))).not.toContain("מעיין");
  });

  it("falls back to the tool's defaults in Hebrew", () => {
    const card = acrosticCard({ ...he, heading: "" }, "en");
    expect(card.d).toBe("rtl");
    expect(card.b[0].h).toBe("מכתב");
    expect(card.b.at(-1).p).toBe("לפעמים ההתחלה אומרת הכול.");
    expect(acrosticCard({ ...he, hint: "none" }, "he").b).toHaveLength(6);
  });

  it("is null when the text doesn't spell the message", () => {
    expect(acrosticCard({ ...en, message: "WATER" }, "en")).toBeNull();
    expect(acrosticCard({ ...en, text: "" }, "en")).toBeNull();
  });
});
