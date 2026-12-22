import { describe, expect, it } from "vitest";
import { jumbleCard } from "./phone.js";

const en = { answer: "WELL", words: "WIND = it moves the dunes\nTENT = where you sleep at camp\nCAMEL = it crosses the desert\nPALM = a tree at the oasis", seed: 1 };
const he = { answer: "חול", words: "נחש = זוחל בין הסלעים\nואדי = נחל שמתמלא רק בחורף\nגמל = הולך במדבר שבוע בלי לשתות", seed: 1 };

describe("jumble phone card", () => {
  it("gives each word its mixed letters, a circled square and boxes", () => {
    const card = jumbleCard(en, "he");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Word jumble");
    const qs = card.b.find((b) => b.q).q;
    expect(qs.map((q) => q.f[0]).sort()).toEqual([4, 4, 4, 5]);
    expect(qs[0].x).toContain("it moves the dunes");
    qs.forEach((q) => expect(q.x.match(/◯/g)).toHaveLength(1));
    expect(card.b.at(-1)).toEqual({ fill: "The answer:", f: [4] });
  });

  it("numbers the circles when the words are in another order", () => {
    const card = jumbleCard({ ...en, mixOrder: true }, "en");
    const nums = card.b.find((b) => b.q).q.map((q) => q.x.match(/◯(\d)/)[1]).sort();
    expect(nums).toEqual(["1", "2", "3", "4"]);
  });

  it("reads right to left in Hebrew", () => {
    const card = jumbleCard(he, "en");
    expect(card.d).toBe("rtl");
    expect(card.b[1].p).toContain("סדרו");
    expect(card.b.find((b) => b.q).q[0].x).toContain("←");
  });

  it("never holds the words or the answer", () => {
    for (const s of [en, he]) {
      const json = JSON.stringify(jumbleCard(s, "en"));
      for (const w of [s.answer, ...s.words.split("\n").map((l) => l.split("=")[0].trim())]) expect(json).not.toContain(w);
    }
    expect(JSON.stringify(jumbleCard(he, "he"))).not.toMatch(/נחש|ואדי|גמל|חול/);
  });

  it("is null when the settings have errors", () => {
    expect(jumbleCard({ ...en, answer: "" }, "en")).toBeNull();
    expect(jumbleCard({ answer: "XYZ", words: "CAT\nDOG\nOWL" }, "en")).toBeNull();
    expect(jumbleCard({}, "en")).toBeNull();
  });
});
