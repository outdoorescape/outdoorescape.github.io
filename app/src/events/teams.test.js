import { describe, expect, it } from "vitest";
import { hidingPlan, teamGroup } from "./teams.js";

const game = (k, places, end) => ({
  id: `g${k}`,
  team: { group: "grp", k, name: `T${k}`, colour: "#000", mark: "●" },
  stations: [
    { id: "a", title: "first", location: "start" },
    ...places.map((p, i) => ({ id: `s${i}`, title: `p${i}`, location: p })),
    ...(end ? [end] : []),
  ],
});

describe("teams' hiding plan", () => {
  it("lists the group's games in team order, and only that group", () => {
    const list = [game(1, []), { id: "x" }, game(0, []), { ...game(2, []), team: { group: "other", k: 0 } }];
    expect(teamGroup(list, "grp").map((g) => g.id)).toEqual(["g0", "g1"]);
  });

  it("says what each team finds at each place, in the first team's order", () => {
    const games = [game(0, ["sofa", "fridge"]), game(1, ["fridge", "sofa"])];
    const { rows } = hidingPlan(games);
    expect(rows.map((r) => r.place)).toEqual(["start", "sofa", "fridge"]);
    // At the sofa: team 0's station 2, team 1's station 3.
    expect(rows[1].cards.map((c) => c.n)).toEqual([2, 3]);
    expect(rows[1].cards.map((c) => c.team.k)).toEqual([0, 1]);
  });

  it("ends at the box's code or the treasure's place", () => {
    const boxed = hidingPlan([game(0, ["sofa"], { id: "z", location: "sofa2", code: "123" })]);
    expect(boxed.end).toEqual({ box: "123" });
    const hidden = hidingPlan([game(0, ["sofa"], { id: "z", location: "sofa2", answer: "under the bed" })]);
    expect(hidden.end).toEqual({ treasure: "under the bed" });
  });
});
