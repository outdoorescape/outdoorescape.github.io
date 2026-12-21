import { describe, expect, it } from "vitest";
import { AGES, LOCKS, PLACES, maxTeams, placesNeeded, quickMinutes, quickPlan, quickTeamPlans } from "./quick.js";

describe("quickPlan", () => {
  for (const lang of ["he", "en"])
    for (const ages of AGES)
      for (const lock of LOCKS)
        for (const n of [3, 4, 5])
          it(`${lang} ${ages} lock ${lock}, ${n} puzzles`, () => {
            const places = PLACES[lang].home.slice(0, placesNeeded(n, lock));
            const plan = quickPlan({ lang, ages, lock, n, places, seed: 7 });
            expect(plan.problems).toBeUndefined();
            expect(plan.stations).toHaveLength(n);
            // Each puzzle waits where the one before it leads.
            plan.stations.forEach((st, i) => {
              if (i > 0) expect(st.fields.location).toBe(plan.stations[i - 1].fields.answer);
            });
            const last = plan.stations[n - 1];
            if (lock === "none") expect(last.fields.answer).toBe(places[n - 1]);
            else {
              expect(last.fields.code).toMatch(new RegExp(`^\\d{${lock}}$`));
              expect(last.fields.lockDigits).toBe(lock);
            }
          });

  it("asks for every place", () => {
    const plan = quickPlan({ lang: "he", lock: "3", n: 4, places: ["מתחת למיטה", "", "בתוך המקרר"] });
    expect(plan.problems[0]).toMatchObject({ code: "quick-missing-place", places: [1] });
  });

  it("refuses the same place twice", () => {
    const plan = quickPlan({ lang: "en", lock: "none", n: 3, places: ["Under the bed", "Under the bed", "By the door"] });
    expect(plan.problems[0].code).toBe("quick-same-place");
  });

  it("is the same game for the same seed", () => {
    const args = { lang: "he", ages: "13+", lock: "4", n: 4, places: PLACES.he.home.slice(0, 3), seed: 42 };
    expect(quickPlan(args)).toEqual(quickPlan(args));
  });

  it("estimates the time", () => {
    expect(quickMinutes(4, "7-10")).toBe(35);
  });
});

describe("teams on different routes", () => {
  const places = PLACES.he.home.slice(0, 4);
  it("sends each team another way, never two at one place at the same step", () => {
    const { plans } = quickTeamPlans({ lang: "he", ages: "10-13", lock: "4", n: 5, places, teams: 4, seed: 9 });
    expect(plans).toHaveLength(4);
    for (let step = 0; step < 4; step++) {
      const at = plans.map((p) => p.stations[step].fields.answer);
      expect(new Set(at).size).toBe(4);
    }
    // Every team still visits every place.
    for (const p of plans) expect(new Set(p.stations.slice(0, 4).map((s) => s.fields.answer))).toEqual(new Set(places));
  });

  it("opens one box: the same code for every team, the same puzzles in the same order", () => {
    const { plans } = quickTeamPlans({ lang: "en", ages: "13+", lock: "3", n: 4, places: PLACES.en.home.slice(0, 3), teams: 3, seed: 5 });
    expect(new Set(plans.map((p) => p.stations.at(-1).fields.code)).size).toBe(1);
    expect(new Set(plans.map((p) => p.stations.map((s) => s.type).join()))).toHaveProperty("size", 1);
    expect(plans.map((p) => p.team.k)).toEqual([0, 1, 2]);
    expect(new Set(plans.map((p) => p.team.group)).size).toBe(1);
  });

  it("keeps the treasure's place last for every team", () => {
    const { plans } = quickTeamPlans({ lang: "he", ages: "7-10", lock: "none", n: 4, places, teams: 3, seed: 2 });
    for (const p of plans) expect(p.stations.at(-1).fields.answer).toBe(places[3]);
  });

  it("allows as many teams as there are places that move", () => {
    expect(maxTeams(3)).toBe(2);
    expect(maxTeams(5)).toBe(4);
    const { plans } = quickTeamPlans({ lang: "he", lock: "3", n: 3, places: places.slice(0, 2), teams: 4, seed: 1 });
    expect(plans).toHaveLength(2);
  });
});
