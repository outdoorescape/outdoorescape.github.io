import { describe, expect, it } from "vitest";
import { logicgridCard } from "./phone.js";
import { planLogicGrid } from "./logicgrid.js";

const HE = `מטפסים: נועה, איתי, מאיה, עומר
מסלול: רכס הגמל, קיר השקיעה, סדק הנשר, גשר הסלע
צבע חבל: אדום, כחול, ירוק, צהוב
שעת יציאה: 7:00, 8:00, 9:00, 10:00`;
const EN = `Climber: Noa, Itai, Maya
Route: Camel Ridge, Sunset Wall, Eagle Crack
Start time: 7:00, 8:00, 9:00`;

describe("logic grid phone card", () => {
  it("gives the categories, every clue and boxes for the code, but not the code", () => {
    const s = { categories: HE, ordered: 3, level: "medium", answer: "code", codeCat: 2, instructions: true, seed: 3 };
    const card = logicgridCard(s, "he");
    const plan = planLogicGrid({ ...s, seed: 3 });
    expect(card.d).toBe("rtl");
    expect(card.b[0].h).toBe("חידת זברה");
    expect(card.b.find((b) => b.l).l[0]).toBe("מטפסים: נועה, איתי, מאיה, עומר");
    const clues = card.b.find((b) => b.q).q;
    expect(clues.map((q) => q.x)).toEqual(plan.clues.map((c) => c.text.he));
    expect(card.b.find((b) => b.fill != null).f).toEqual([4]);
    expect(JSON.stringify(card)).not.toContain(plan.answer.value);
    // The table to work in is empty: no solution in it.
    const table = card.b.find((b) => b.t).t;
    expect(table.h).toEqual(["מטפסים", "מסלול", "צבע חבל", "שעת יציאה"]);
    expect(table.r.map((r) => r[0])).toEqual(["נועה", "איתי", "מאיה", "עומר"]);
    expect(table.r.flatMap((r) => r.slice(1)).every((c) => c === "")).toBe(true);
  });

  it("asks the question in English without its answer next to it", () => {
    const card = logicgridCard({ categories: EN, ordered: 2, answer: "question", askItem: 1, askCat: 1, instructions: false, seed: 2 }, "en");
    expect(card.d).toBe("ltr");
    expect(card.b.some((b) => b.p?.startsWith("Each item"))).toBe(false);
    const last = card.b.at(-2);
    expect(last).toEqual({ p: "Which route goes with Itai?", b: 1 });
    expect(card.b.some((b) => b.fill != null)).toBe(false);
  });

  it("makes no card when the categories don't make a puzzle", () => {
    expect(logicgridCard({ categories: "A: x, y\nB: z, w" }, "en")).toBeNull();
    expect(logicgridCard({}, "he")).toBeNull();
  });
});
