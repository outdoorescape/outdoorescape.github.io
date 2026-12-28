import { describe, expect, it } from "vitest";
import { AGES, LOCKS, PLACES, maxTeams, placesNeeded, quickMinutes, quickPlan, quickTeamPlans } from "./quick.js";

describe("quickPlan", () => {
  for (const lang of ["he", "en", "es"])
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
              // (An answer may also take the place's picture's name: "place|picture".)
              if (i > 0) expect(st.fields.location).toBe(plan.stations[i - 1].fields.answer.split("|")[0]);
            });
            const last = plan.stations[n - 1];
            if (lock === "none") expect(last.fields.answer.split("|")[0]).toBe(places[n - 1]);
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

  it("builds a Spanish game in Spanish, in every place it suggests", () => {
    for (const where of ["home", "garden", "park"]) {
      const places = PLACES.es[where].slice(0, 4);
      const plan = quickPlan({ lang: "es", where, ages: "10-13", lock: "none", n: 4, places, seed: 3 });
      expect(plan.problems).toBeUndefined();
      expect(plan.name).toMatch(/^Juego rápido/);
      expect(plan.play.finale).toContain("Habéis encontrado");
      expect(plan.page.safety).toMatch(/^No escondas/);
      expect(plan.stations[0].fields.location).toBe("Se entrega a los jugadores al comienzo");
      expect(plan.stations.at(-1).fields.opens).toMatch(/^¡El tesoro espera /);
      expect(plan.stations.map((st) => st.fields.answer)).toEqual(places);
      // The places stay messages: a word search or a cipher of the place, not only signs.
      expect(plan.stations.some((st) => st.type !== "symbols")).toBe(true);
    }
  });

  it("tells a story in Spanish at the start of a Spanish game", () => {
    const plan = quickPlan({ lang: "es", lock: "3", n: 3, places: PLACES.es.home.slice(0, 2), story: "dragon", seed: 1 });
    expect(plan.play.intro).toContain("dragón");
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

  it("names Spanish teams in Spanish", () => {
    const { plans } = quickTeamPlans({ lang: "es", ages: "13+", lock: "3", n: 4, places: PLACES.es.home.slice(0, 3), teams: 3, seed: 5 });
    expect(plans.map((p) => p.team.name)).toEqual(["Equipo azul", "Equipo rojo", "Equipo verde"]);
    expect(plans[0].page.prep).toMatch(/^3 equipos/);
  });

  it("allows as many teams as there are places that move", () => {
    expect(maxTeams(3)).toBe(2);
    expect(maxTeams(5)).toBe(4);
    const { plans } = quickTeamPlans({ lang: "he", lock: "3", n: 3, places: places.slice(0, 2), teams: 4, seed: 1 });
    expect(plans).toHaveLength(2);
  });
});

describe("quick games for children who can't read yet", () => {
  const PHOTO = "data:image/jpeg;base64,AAAA";

  it("finds places by pictures for ages 5–7, taking the picture's name too", () => {
    const places = ["מתחת למיטה", "ליד העציץ", "בארון הנעליים"];
    const plan = quickPlan({ lang: "he", ages: "5-7", lock: "3", n: 4, places, seed: 4 });
    expect(plan.stations.slice(0, 3).map((s) => s.type)).toEqual(["picture-diff", "shadows", "colour-reveal"]);
    expect(plan.stations.slice(0, 3).map((s) => s.settings.answer)).toEqual(["bed", "plant", "shoe"]);
    expect(plan.stations[0].fields.answer).toBe("מתחת למיטה|מיטה");
  });

  it("keeps letters for a place without a picture, and for older children", () => {
    const young = quickPlan({ lang: "he", ages: "5-7", lock: "none", n: 3, places: ["בתוך המקרר", "מתחת למיטה", "ליד הדלת"], seed: 4 });
    expect(young.stations[0].type).toBe("symbols");
    const older = quickPlan({ lang: "he", ages: "7-10", lock: "none", n: 3, places: ["מתחת למיטה", "ליד העציץ", "ליד הדלת"], seed: 4 });
    expect(older.stations.some((s) => ["picture-diff", "colour-reveal", "shadows"].includes(s.type))).toBe(false);
  });

  it("lets the organiser choose the picture, or none", () => {
    const plan = quickPlan({ lang: "en", ages: "5-7", lock: "none", n: 3, places: ["In the fridge", "Under the bed", "By the door"], pictures: ["cereal", "", undefined], seed: 2 });
    expect(plan.stations[0].settings.answer).toBe("cereal");
    expect(plan.stations[1].type).toBe("letter-maze");
    expect(plan.stations[2].settings.answer).toBe("door");
  });

  it("makes a jigsaw of a place's photo, at any age, and asks for the pieces to be cut", () => {
    const plan = quickPlan({ lang: "en", ages: "10-13", lock: "3", n: 3, places: ["Under the bed", "By the door"], photos: [PHOTO], seed: 2 });
    expect(plan.stations[0]).toMatchObject({ type: "jigsaw", image: PHOTO, settings: { source: "image", rows: 4, cols: 3 } });
    expect(plan.stations[1].image).toBeUndefined();
    expect(plan.page.prep).toContain("jigsaw");
  });

  it("takes turns between the three picture puzzles", () => {
    const places = ["מתחת למיטה", "ליד העציץ", "בארון הנעליים", "מאחורי הווילון", "ליד הדלת"];
    const plan = quickPlan({ lang: "he", ages: "5-7", lock: "none", n: 5, places, seed: 1 });
    expect(plan.stations.map((s) => s.type)).toEqual(["picture-diff", "shadows", "colour-reveal", "picture-diff", "shadows"]);
    expect(plan.stations[1].settings).toMatchObject({ answer: "plant", where: "home" });
    expect(plan.stations[2].settings).toMatchObject({ answer: "shoe", level: "medium" });
  });

  it("opens the box by counting for ages 5–7, with no 0 in the code", () => {
    for (let seed = 1; seed < 30; seed++) {
      const plan = quickPlan({ lang: "he", ages: "5-7", lock: "4", n: 4, places: ["מתחת למיטה", "ליד העציץ", "בארון הנעליים"], seed });
      const last = plan.stations.at(-1);
      expect(last.type).toBe("count");
      expect(last.fields.code).toMatch(/^[1-9]{4}$/);
      expect(last.settings.code).toBe(last.fields.code);
    }
  });

  it("opens with the chosen story, on the phone too", () => {
    const plan = quickPlan({ lang: "en", ages: "5-7", lock: "none", n: 3, places: ["Under the bed", "By the door", "In the bath"], story: "dragon", seed: 2 });
    expect(plan.story).toBe("dragon");
    expect(plan.play.intro).toContain("little dragon");
    const plain = quickPlan({ lang: "en", ages: "5-7", lock: "none", n: 3, places: ["Under the bed", "By the door", "In the bath"], seed: 2 });
    expect(plain.story).toBeUndefined();
  });

  it("makes a close-up of a place's photo, with hint cards kept by the organiser", () => {
    const crop = { x: 0.1, y: 0.2, w: 0.3, h: 0.4 };
    const plan = quickPlan({ lang: "en", ages: "7-10", lock: "none", n: 3, places: ["Under the bed", "By the door", "In the bath"], photos: ["", { src: PHOTO, use: "closeup", crop }], seed: 3 });
    expect(plan.stations[1]).toMatchObject({ type: "photo-clue", image: PHOTO, settings: { location: "By the door", hints: 2, cropX: 0.1, cropY: 0.2, cropW: 0.3, cropH: 0.4 } });
    expect(plan.stations[1].fields.answer).toBe("By the door");
    expect(plan.page.prep).toContain("hint cards");
    expect(plan.page.prep).not.toContain("jigsaw");
  });

  it("keeps each photo with its place on every team's route", () => {
    const places = ["Under the bed", "By the door", "In the bath"];
    const { plans } = quickTeamPlans({ lang: "en", ages: "7-10", lock: "4", n: 4, places, photos: [PHOTO, "", ""], teams: 3, seed: 6 });
    for (const p of plans) {
      const st = p.stations.find((s) => s.type === "jigsaw");
      expect(st.fields.answer).toBe("Under the bed");
    }
  });
});

describe("quick games for ages 10–13", () => {
  it("open the lock with a pentomino shape whose marked pieces give the code", async () => {
    const { planPentomino } = await import("../tools/pentomino/pentomino.js");
    for (const lang of ["he", "en", "es"])
      for (const lock of ["3", "4"]) {
        const plan = quickPlan({ lang, ages: "10-13", lock, n: 4, places: ["Under the bed", "By the door", "In the shoe"], seed: 5 });
        const st = plan.stations.at(-1);
        expect(st.type).toBe("pentomino");
        expect(st.settings.code).toHaveLength(Number(lock));
        expect(st.fields.title).toBeTruthy();
        const p = planPentomino(st.settings);
        expect(p.problems.filter((x) => x.level === "error")).toEqual([]);
        const digitOf = Object.fromEntries(p.pieces.map((x) => [x.name, x.digit]));
        expect(p.marks.map((m) => digitOf[m.piece]).join("")).toBe(st.settings.code);
      }
  });
});
