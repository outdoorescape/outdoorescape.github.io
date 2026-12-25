import { describe, expect, it } from "vitest";
import { hasPhoneVersion, phoneCardOf, phoneChoice } from "./phoneCards.js";

const football = { message: "2130", teams: 3, names: ["Lions", "Owls", "Foxes"], columns: "auto", seed: 1 };
const guidebook = {
  book: "the park map",
  questions: "2 | The bird on the park's emblem | Owl\n3 | The colour of the short trail | Amber\n5 | The animal on the trail markers | Kestrel",
  word: "OAK",
  final: "How many minutes from the car park?",
  message: "35",
};

describe("phone cards", () => {
  it("are made only when the organisers chose the phone version", () => {
    expect(phoneCardOf({ type: "football" }, football, "en")).toBeNull();
    expect(phoneCardOf({ type: "cube" }, { phone: true }, "en")).toBeNull();
  });

  it("lay out the league table, and the matches to work out", () => {
    const card = phoneCardOf({ type: "football" }, { ...football, phone: true }, "en");
    expect(card.d).toBe("ltr");
    const table = card.b.find((b) => b.t).t;
    expect(table.r).toHaveLength(3);
    expect(table.r.map((r) => r[0]).sort()).toEqual(["Foxes", "Lions", "Owls"]);
    const asked = card.b.find((b) => b.m).m;
    expect(asked.length).toBe(2); // two digits a match: "2130" asks two
    // The code itself never travels in the card.
    expect(JSON.stringify(card)).not.toContain("2130");
  });

  it("gives each guidebook question boxes for its answer, and none of the answers", () => {
    const card = phoneCardOf({ type: "guidebook" }, { ...guidebook, phone: true }, "en");
    const qs = card.b.find((b) => b.q);
    expect(qs.first).toBe(1);
    expect(qs.q.map((q) => q.f)).toEqual([[3], [5], [7]]);
    expect(qs.q[0].pg).toContain("2");
    expect(JSON.stringify(card)).not.toMatch(/Owl"|Amber|Kestrel|OAK/);
    expect(card.b.at(-1).f).toEqual([2]); // the code's boxes
  });
});

describe("where a station plays, in a mixed game", () => {
  it("paper only, could be on the phone, on the phone, or chosen but needing its page", () => {
    expect(hasPhoneVersion("wheel")).toBe(true);
    expect(phoneChoice({ type: "grille" }, { phone: true }, "he")).toBe("none");
    expect(phoneChoice({ type: "clocks" }, {}, "he")).toBe("paper");
    expect(phoneChoice({ type: "clocks" }, { phone: true }, "he")).toBe("phone"); // only chosen: its defaults work
    expect(phoneChoice({ type: "scytale" }, { phone: true, message: "x" }, "he")).toBe("phone");
    expect(phoneChoice({ type: "route-map" }, { phone: true, apart: true }, "he")).toBe("stays");
  });

  it("keeps a wheel, a strip or two transparencies on paper when the phone can't make them", () => {
    for (const type of ["wheel", "scytale", "overlay"]) {
      expect(phoneChoice({ type }, { phone: true }, "he"), type).toBe("phone"); // only chosen: its defaults work
      expect(phoneChoice({ type }, { phone: true, message: "" }, "he"), type).toBe("stays");
    }
  });
});
