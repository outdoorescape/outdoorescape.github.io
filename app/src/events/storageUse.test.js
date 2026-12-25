import { describe, expect, it } from "vitest";
import { clearKind, sizeText, storageUse } from "./storageUse.js";

function fake(data) {
  const m = new Map(Object.entries(data));
  return {
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    removeItem: (k) => m.delete(k),
    has: (k) => m.has(k),
  };
}

const evs = [{ id: "a1", name: "Big", stations: [] }, { id: "b2", name: "Small", stations: [] }];
const data = () => ({
  "outdoorescape.events.v1": JSON.stringify(evs),
  "outdoorescape.event.a1.s1": "x".repeat(5000),
  "outdoorescape.event.a1.s1.image": "y".repeat(20000),
  "outdoorescape.event.b2.s9": "z".repeat(100),
  "outdoorescape.event.gone.s1": "w".repeat(300), // an event no longer in the list
  "outdoorescape.try.abc": "t".repeat(3000),
  "outdoorescape.play.try-abc": "p".repeat(400),
  "outdoorescape.play.g7": "q".repeat(700),
  "outdoorescape.card.g7.2": "c".repeat(50),
  "outdoorescape.grille.v1": "g".repeat(900),
  "outdoorescape.map.image": "m".repeat(1200),
  "outdoorescape.lang": "he",
});

describe("what the browser's storage holds", () => {
  it("counts every key and value, by what they belong to", () => {
    const st = fake(data());
    const u = storageUse(st, evs);
    const all = Object.entries(data()).reduce((n, [k, v]) => n + k.length + v.length, 0);
    expect(u.used).toBe(all);
    expect(u.events.map((e) => e.id)).toEqual(["a1", "b2"]);
    expect(u.events[0].size).toBe(JSON.stringify(evs[0]).length + "outdoorescape.event.a1.s1".length + 5000 + "outdoorescape.event.a1.s1.image".length + 20000);
    expect(u.tryouts).toBe("outdoorescape.try.abc".length + 3000 + "outdoorescape.play.try-abc".length + 400);
    expect(u.played).toBe("outdoorescape.play.g7".length + 700 + "outdoorescape.card.g7.2".length + 50);
    expect(u.tools).toBe("outdoorescape.grille.v1".length + 900 + "outdoorescape.map.image".length + 1200);
    const parts = u.events.reduce((n, e) => n + e.size, 0) + u.tryouts + u.played + u.tools + u.other;
    expect(parts).toBe(u.used);
    expect(u.share).toBeCloseTo(u.used / u.limit);
  });

  it("clears try-outs or played games, and nothing else", () => {
    const st = fake(data());
    expect(clearKind(st, "tryouts")).toBe(2);
    expect(st.has("outdoorescape.play.g7")).toBe(true);
    expect(clearKind(st, "played")).toBe(2);
    expect(st.has("outdoorescape.event.a1.s1")).toBe(true);
    expect(st.has("outdoorescape.grille.v1")).toBe(true);
    expect(clearKind(st, "events")).toBe(0);
  });

  it("says sizes as people do", () => {
    expect(sizeText(10)).toBe("1 KB");
    expect(sizeText(300 * 1024)).toBe("300 KB");
    expect(sizeText(2.5 * 1024 * 1024)).toBe("2.5 MB");
  });
});
