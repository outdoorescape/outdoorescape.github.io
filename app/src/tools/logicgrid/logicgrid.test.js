import { describe, expect, it } from "vitest";
import { logicGridDefaults } from "./defaults.js";
import { clueText, countSolutions, decode, encode, gridBlocks, holds, makeSpace, parseCategories, planLogicGrid, solveAll } from "./logicgrid.js";

const HE = `מטפסים: נועה, איתי, מאיה, עומר
מסלול: רכס הגמל, קיר השקיעה, סדק הנשר, גשר הסלע
צבע חבל: אדום, כחול, ירוק, צהוב
שעת יציאה: 7:00, 8:00, 9:00, 10:00`;
const EN = `Climber: Noa, Itai, Maya
Route: Camel Ridge, Sunset Wall, Eagle Crack
Start time: 7:00, 8:00, 9:00`;

describe("parseCategories", () => {
  it("reads a name and comma separated items per line", () => {
    expect(parseCategories("Colour: red, blue ,green\n\nx, y")).toEqual([
      { name: "Colour", items: ["red", "blue", "green"] },
      { name: "", items: ["x", "y"] },
    ]);
  });
});

describe("solver", () => {
  const space = makeSpace(3, 3, 2);

  it("encodes and decodes every solution", () => {
    for (let i = 0; i < space.N; i++) expect(encode(space, decode(space, i))).toBe(i);
  });

  it("brute force and backtracking agree", () => {
    const clues = [
      { type: "not", a: [0, 0], b: [1, 0] },
      { type: "before", a: [0, 1], b: [1, 2] },
    ];
    const all = solveAll(space, clues);
    expect(all.length).toBeGreaterThan(1);
    expect(countSolutions(space, clues, 1000)).toBe(all.length);
    for (const idx of all) {
      const p = decode(space, idx);
      expect(clues.every((c) => holds(space, p, c))).toBe(true);
    }
  });

  it("finds exactly the matching solution for a full set of direct clues", () => {
    const clues = [0, 1, 2].flatMap((s) => [
      { type: "same", a: [0, s], b: [1, (s + 1) % 3] },
      { type: "same", a: [0, s], b: [2, (s + 2) % 3] },
    ]);
    const [only, ...rest] = solveAll(space, clues);
    expect(rest).toEqual([]);
    const p = decode(space, only);
    expect(space.perms[p[1]]).toEqual([1, 2, 0]);
    expect(space.perms[p[2]]).toEqual([2, 0, 1]);
  });
});

describe("planLogicGrid", () => {
  for (const level of ["easy", "medium", "hard"]) {
    it(`gives a unique solution with only needed clues (${level})`, () => {
      const plan = planLogicGrid({ categories: HE, ordered: 3, level, seed: 4 });
      expect(plan.problems).toEqual([]);
      const space = makeSpace(plan.m, plan.n, plan.ordered);
      const all = solveAll(space, plan.clues);
      expect(all).toEqual([plan.index]);
      // The hidden solution fits every clue.
      expect(plan.clues.every((c) => holds(space, plan.pidx, c))).toBe(true);
      // Every needed clue is needed: without it there is more than one solution.
      const needed = plan.clues.filter((c) => c.needed);
      for (const c of needed) expect(countSolutions(space, needed.filter((k) => k !== c))).toBeGreaterThan(1);
    });
  }

  it("keeps the asked pair out of the clues and gives its answer", () => {
    const plan = planLogicGrid({ categories: EN, answer: "question", askItem: 0, askCat: 1, seed: 2 });
    const right = plan.solution[0][1];
    expect(plan.answer.value).toBe(plan.cats[1].items[right]);
    expect(plan.clues.some((c) => c.type === "same" && c.a + "" === "0,0" && c.b + "" === `1,${right}`)).toBe(false);
  });

  it("derives a code from the positions of the items", () => {
    const plan = planLogicGrid({ categories: EN, answer: "code", codeCat: 2, seed: 5 });
    expect(plan.answer.value).toBe(plan.solution.map((row) => row[2] + 1).join(""));
    expect(plan.answer.value).toHaveLength(3);
  });

  it("is reproducible from the seed", () => {
    const a = planLogicGrid({ categories: HE, ordered: 3, seed: 9 });
    const b = planLogicGrid({ categories: HE, ordered: 3, seed: 9 });
    expect(a.clues.map((c) => c.text.en)).toEqual(b.clues.map((c) => c.text.en));
  });

  it("reports bad category lists", () => {
    expect(planLogicGrid({ categories: "A: 1, 2, 3\nB: 4, 5, 6" }).problems[0].code).toBe("lg-cat-count");
    expect(planLogicGrid({ categories: "A: 1, 2, 3\nB: 4, 5, 6\nC: 7, 8" }).problems[0].code).toBe("lg-uneven");
    expect(planLogicGrid({ categories: "A: 1, 2\nB: 4, 5\nC: 7, 8" }).problems[0].code).toBe("lg-item-count");
    expect(planLogicGrid({ categories: "A: 1, 2, 3\nB: 1, 5, 6\nC: 7, 8, 9" }).problems[0].code).toBe("lg-duplicate");
  });
});

describe("clueText", () => {
  const cats = parseCategories(EN);
  const heCats = parseCategories(HE);
  it("writes every clue type in English", () => {
    expect(clueText({ type: "same", a: [0, 0], b: [1, 1] }, cats, "en")).toBe("Noa goes with Sunset Wall.");
    expect(clueText({ type: "not", a: [0, 0], b: [2, 1] }, cats, "en")).toBe("Noa does not go with 8:00.");
    expect(clueText({ type: "either", a: [0, 2], b: [1, 0], c: [1, 2] }, cats, "en")).toBe("Maya goes with either Camel Ridge or Eagle Crack.");
    expect(clueText({ type: "before", a: [0, 1], b: [1, 0] }, cats, "en", 2)).toBe("By start time: Itai comes before Camel Ridge.");
    expect(clueText({ type: "next", a: [0, 1], b: [0, 2] }, cats, "en", 2)).toBe("By start time: Itai comes right after Maya.");
  });
  it("writes every clue type in Hebrew", () => {
    expect(clueText({ type: "same", a: [0, 0], b: [2, 0] }, heCats, "he")).toBe("נועה ו־אדום הולכים יחד.");
    expect(clueText({ type: "not", a: [0, 1], b: [1, 0] }, heCats, "he")).toBe("איתי ו־רכס הגמל לא הולכים יחד.");
    expect(clueText({ type: "either", a: [0, 2], b: [2, 1], c: [2, 3] }, heCats, "he")).toBe("כחול או צהוב – אחד מהם הולך יחד עם מאיה.");
    expect(clueText({ type: "before", a: [0, 3], b: [2, 2] }, heCats, "he", 3)).toBe("לפי שעת יציאה: עומר לפני ירוק.");
    expect(clueText({ type: "next", a: [1, 0], b: [0, 0] }, heCats, "he", 3)).toBe("לפי שעת יציאה: רכס הגמל מיד אחרי נועה.");
  });
});

describe("Spanish", () => {
  const ES = logicGridDefaults("es").categories;
  for (const level of ["easy", "medium", "hard"]) {
    it(`plans the Spanish sample with one solution (${level})`, () => {
      const plan = planLogicGrid({ categories: ES, ordered: 3, level, answer: "code", seed: 1 });
      expect(plan.problems).toEqual([]);
      expect(plan.rtl).toBe(false);
      expect(solveAll(makeSpace(plan.m, plan.n, plan.ordered), plan.clues)).toEqual([plan.index]);
      expect(plan.clues.every((c) => c.text.es && !/undefined/.test(c.text.es))).toBe(true);
    });
  }
  it("writes every clue type in Spanish", () => {
    const cats = parseCategories(ES);
    expect(clueText({ type: "same", a: [0, 0], b: [2, 0] }, cats, "es")).toBe("Lucía va con Rojo.");
    expect(clueText({ type: "not", a: [0, 1], b: [1, 0] }, cats, "es")).toBe("Mateo no va con Cresta del Cóndor.");
    expect(clueText({ type: "either", a: [0, 2], b: [2, 1], c: [2, 3] }, cats, "es")).toBe("Sofía va con Azul o con Amarillo.");
    expect(clueText({ type: "before", a: [0, 3], b: [2, 2] }, cats, "es", 3)).toBe("Por hora de salida: Diego va antes que Verde.");
    expect(clueText({ type: "next", a: [1, 0], b: [0, 0] }, cats, "es", 3)).toBe("Por hora de salida: Cresta del Cóndor va justo después de Lucía.");
  });
});

describe("gridBlocks", () => {
  it("makes the staircase of blocks", () => {
    const g = gridBlocks(4);
    expect(g.cols).toEqual([1, 2, 3]);
    expect(g.rows).toEqual([0, 3, 2]);
    expect(g.blocks.map((b) => `${b.rowCat}x${b.colCat}`)).toEqual(["0x1", "0x2", "0x3", "3x1", "3x2", "2x1"]);
  });
});
