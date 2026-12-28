import { describe, expect, it } from "vitest";
import { CHALLENGES } from "./challenges.js";
import { hasPhoneVersion } from "./tools/phoneCards.js";
import { FILTERS, counts, filterList, found, isFiltered, matches, readFilter, sortList } from "./challengeFilter.js";

const easy = { level: 1, kind: ["cipher"], gives: ["number"], prep: "print", name: { he: "סמלים", en: "Symbols" }, desc: { he: "", en: "A key page" } };
const cut = { level: 2, kind: ["hands", "cipher"], gives: ["word"], prep: "cut", name: { he: "גלגל", en: "Wheel" }, desc: { he: "", en: "Cut out" } };
const extra = { level: 3, kind: ["way"], gives: ["place"], prep: "extra", name: { he: "שמש", en: "Sun" }, desc: { he: "צֵל", en: "" } };
const all = [easy, cut, extra];

describe("challenge filters", () => {
  it("names and describes every challenge in Spanish too", () => {
    for (const c of CHALLENGES) {
      expect(c.name.es, c.id).toBeTruthy();
      expect(c.desc.es, c.id).toBeTruthy();
    }
    expect(found(CHALLENGES.find((c) => c.id === "grille"), "rejilla")).toBe(true);
    expect(sortList(CHALLENGES, "name", "es").length).toBe(CHALLENGES.length);
  });
  it("tags every challenge with a kind, a level, answers and what it needs", () => {
    for (const c of CHALLENGES) {
      expect(c.kind.length).toBeGreaterThan(0);
      for (const k of c.kind) expect(FILTERS.kind).toContain(k);
      expect(FILTERS.level).toContain(String(c.level));
      expect(c.gives.length).toBeGreaterThan(0);
      for (const g of c.gives) expect(FILTERS.gives).toContain(g);
      expect(FILTERS.prep).toContain(c.prep);
    }
  });

  it("shows a challenge with any chosen value in every filter", () => {
    expect(filterList(all, {})).toHaveLength(3);
    expect(filterList(all, { level: ["2"] })).toEqual([cut]);
    expect(filterList(all, { level: ["1", "3"] })).toEqual([easy, extra]);
    expect(filterList(all, { kind: ["cipher"] })).toEqual([easy, cut]);
    expect(filterList(all, { kind: ["cipher"], prep: ["cut"] })).toEqual([cut]);
    expect(filterList(all, { prep: ["print", "cut"] })).toEqual([easy, cut]);
  });

  it("searches names and descriptions in every language, ignoring vowel points", () => {
    expect(found(easy, "key")).toBe(true);
    expect(found(easy, "סמל")).toBe(true);
    expect(found(extra, "צל")).toBe(true);
    expect(found(cut, "wheel out")).toBe(true);
    expect(found(cut, "wheel map")).toBe(false);
    expect(matches(cut, { q: "WHEEL", level: ["2"] })).toBe(true);
  });

  it("counts what each value would show given the other filters", () => {
    const c = counts(all, { kind: ["cipher"] });
    expect(c.level).toEqual({ 1: 1, 2: 1, 3: 0 });
    expect(c.kind).toEqual({ cipher: 2, words: 0, logic: 0, hands: 1, way: 1 });
  });

  it("reads older remembered filters", () => {
    expect(readFilter({ level: "2", gives: "", prep: "nope" })).toEqual({ q: "", kind: [], level: ["2"], gives: [], prep: [], play: [] });
    expect(readFilter(null).level).toEqual([]);
    expect(isFiltered(readFilter({ q: " " }))).toBe(false);
    expect(isFiltered(readFilter({ kind: ["way"] }))).toBe(true);
  });

  it("sorts easiest first or by name", () => {
    expect(sortList([extra, easy, cut], "easy")).toEqual([easy, cut, extra]);
    expect(sortList(all, "name", "en").map((c) => c.name.en)).toEqual(["Sun", "Symbols", "Wheel"]);
    expect(sortList(all, "studio")).toBe(all);
  });
});

describe("the hub's phone filter", () => {
  it("shows the challenges that play on the phone too, or only those on paper", () => {
    const ready = CHALLENGES.filter((c) => c.component);
    const phone = filterList(ready, { ...readFilter({}), play: ["phone"] });
    const paper = filterList(ready, { ...readFilter({}), play: ["paper"] });
    expect(phone.length).toBeGreaterThan(30);
    expect(phone.every((c) => c.phone)).toBe(true);
    expect(paper.every((c) => !c.phone)).toBe(true);
    expect(phone.length + paper.length).toBe(ready.length);
    expect(readFilter({ play: "phone" }).play).toEqual(["phone"]);
  });
});

describe("the hub's phone mark", () => {
  it("is on exactly the challenges the phone can play (a version for the screen, or the camera)", () => {
    const camera = new Set(["red-filter", "camera-grille"]);
    for (const c of CHALLENGES.filter((x) => x.component)) expect(!!c.phone, c.id).toBe(hasPhoneVersion(c.id) || camera.has(c.id));
  });
});
