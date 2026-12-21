import { describe, expect, it } from "vitest";
import { AGES, LOCKS, PLACES, placesNeeded, quickMinutes, quickPlan } from "./quick.js";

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
