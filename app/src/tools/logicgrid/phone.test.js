import { describe, expect, it } from "vitest";
import { logicgridCard } from "./phone.js";
import { planLogicGrid } from "./logicgrid.js";
import { logicGridDefaults } from "./defaults.js";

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
    // The grid to work in: the paper's blocks, each pair under its heading, all squares empty.
    expect(card.b.some((b) => b.t)).toBe(false);
    const grids = card.b.filter((b) => b.g);
    expect(grids).toHaveLength(6);
    const heads = card.b.filter((b, i) => card.b[i + 1]?.g).map((b) => b.p);
    expect(heads).toEqual([
      "מטפסים × מסלול", "מטפסים × צבע חבל", "מטפסים × שעת יציאה",
      "שעת יציאה × מסלול", "שעת יציאה × צבע חבל", "צבע חבל × מסלול",
    ]);
    expect(grids[0]).toEqual({
      g: [["", "", "", ""], ["", "", "", ""], ["", "", "", ""], ["", "", "", ""]],
      tap: "tick", side: ["נועה", "איתי", "מאיה", "עומר"], top: ["רכס הגמל", "קיר השקיעה", "סדק הנשר", "גשר הסלע"], vt: 1,
    });
    expect(grids.flatMap((b) => b.g.flat()).every((c) => c === "")).toBe(true);
    expect(grids.some((b) => b.ltr)).toBe(false);
  });

  it("asks the question in English without its answer next to it", () => {
    const card = logicgridCard({ categories: EN, ordered: 2, answer: "question", askItem: 1, askCat: 1, instructions: false, seed: 2 }, "en");
    expect(card.d).toBe("ltr");
    expect(card.b.some((b) => b.p?.startsWith("Each item"))).toBe(false);
    expect(card.b).toContainEqual({ p: "Which route goes with Itai?", b: 1 });
    // Three categories: three blocks, the last one start time against route.
    const grids = card.b.filter((b) => b.g);
    expect(grids).toHaveLength(3);
    expect(grids[2].side).toEqual(["7:00", "8:00", "9:00"]);
    expect(grids[2].top).toEqual(["Camel Ridge", "Sunset Wall", "Eagle Crack"]);
    expect(card.b.some((b) => b.fill != null)).toBe(false);
  });

  it("speaks Spanish for the Spanish sample", () => {
    const s = { ...logicGridDefaults("es"), seed: 1 };
    const card = logicgridCard(s, "es");
    const plan = planLogicGrid({ ...s, seed: 1 });
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Acertijo de lógica");
    expect(card.b.find((b) => b.q).q.map((q) => q.x)).toEqual(plan.clues.map((c) => c.text.es));
    expect(card.b.find((b) => b.fill != null).fill).toBe("Código:");
  });

  it("makes no card when the categories don't make a puzzle", () => {
    expect(logicgridCard({ categories: "A: x, y\nB: z, w" }, "en")).toBeNull();
    expect(logicgridCard({}, "he")).toBeNull();
  });
});
