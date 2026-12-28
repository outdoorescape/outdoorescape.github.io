import { describe, expect, it } from "vitest";
import { footballDefaults } from "./defaults.js";
import { footballCard } from "./phone.js";
import { codeScores, matchesOf, planLeague, solveTable, sortedTable, tableOf } from "./football.js";

describe("league table", () => {
  it("lists every pairing once", () => {
    expect(matchesOf(3)).toEqual([[0, 1], [0, 2], [1, 2]]);
    expect(matchesOf(4)).toHaveLength(6);
  });

  it("builds the table from results", () => {
    const rows = tableOf(3, [[2, 2], [1, 0], [3, 0]]);
    expect(rows[0]).toMatchObject({ P: 2, W: 1, D: 1, L: 0, GF: 3, GA: 2, Pts: 4 });
    expect(rows[1]).toMatchObject({ W: 1, D: 1, GF: 5, GA: 2, Pts: 4 });
    expect(rows[2]).toMatchObject({ L: 2, GF: 0, GA: 4, Pts: 0 });
    expect(sortedTable(rows).map((r) => r.team)).toEqual([1, 0, 2]);
  });

  it("finds that a table with no possible results has no answer", () => {
    const rows = [
      { team: 0, P: 2, W: 1, D: 1, L: 0, GF: 2, GA: 0, Pts: 4 },
      { team: 1, P: 2, W: 1, D: 1, L: 0, GF: 2, GA: 0, Pts: 4 },
      { team: 2, P: 2, W: 0, D: 0, L: 2, GF: 1, GA: 3, Pts: 0 },
    ];
    expect(solveTable(3, rows, { asked: [0] }).answers).toEqual([]);
  });

  it("finds when a table allows more than one answer, and settles it with a told score", () => {
    // Every team won once and lost once 1:0: the wins could go either way round.
    const rows = tableOf(3, [[0, 1], [1, 0], [0, 1]]);
    expect(solveTable(3, rows, { asked: [0] }).answers.sort()).toEqual(["0:1", "1:0"]);
    expect(solveTable(3, rows, { asked: [0], given: { 1: [1, 0] } }).answers).toEqual(["0:1"]);
  });

  it("reads a code as scores", () => {
    expect(codeScores("2 0 1 3")).toMatchObject({ bad: [], odd: false, scores: [[2, 0], [1, 3]] });
    expect(codeScores("201").odd).toBe(true);
    expect(codeScores("2x").bad).toEqual(["x"]);
  });

  it("plans tables whose asked scores have exactly one answer, and give the code", () => {
    for (const [code, n] of [["20", 3], ["4213", 3], ["110220", 3], ["5103", 4], ["302112", 4], ["00000000", 4]]) {
      for (let seed = 1; seed <= 4; seed++) {
        const plan = planLeague({ code, n, seed });
        expect(plan.problems, `${code} ${seed}`).toEqual([]);
        expect(plan.asked.map((m) => plan.results[m].join("")).join("")).toBe(code);
        const solved = solveTable(n, plan.rows, { full: plan.full, asked: plan.asked, given: plan.given });
        expect(solved.answers).toEqual([plan.asked.map((m) => plan.results[m].join(":")).join(",")]);
        expect(solved.complete).toBe(true);
        for (const m of Object.keys(plan.given)) expect(plan.asked).not.toContain(Number(m));
      }
    }
  });

  it("says what is wrong with a code", () => {
    expect(planLeague({ code: "" }).problems[0].code).toBe("fb-no-code");
    expect(planLeague({ code: "123" }).problems[0].code).toBe("fb-odd");
    expect(planLeague({ code: "1234567" + "8", n: 3 }).problems.map((p) => p.code)).toContain("fb-too-long");
    expect(planLeague({ code: "1a" }).problems[0].code).toBe("fb-bad-digits");
  });
});

describe("league table in Spanish", () => {
  it("starts with Spanish team names and makes a Spanish, left-to-right phone card", () => {
    const s = footballDefaults("es");
    expect(s.names).toEqual(["Rojos", "Azules", "Verdes", "Amarillos"]);
    const card = footballCard(s, "es");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("La clasificación");
    expect(card.b.find((b) => b.t).t.h[0]).toBe("Equipo");
    expect(card.b.find((b) => b.t).t.r.map((r) => r[0]).sort()).toEqual(["Azules", "Rojos", "Verdes"]);
  });

  it("uses the Spanish names on a card whose names were left empty", () => {
    const card = footballCard({ message: "2130", teams: 3, names: [] }, "es");
    expect(card.b.find((b) => b.m).m.flatMap((m) => [m.a, m.b]).every((x) => ["Rojos", "Azules", "Verdes"].includes(x))).toBe(true);
  });
});
