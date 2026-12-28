import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { planClocks, timeText } from "./clocks.js";
import { clocksCard } from "./phone.js";

const figs = (card) => card.b.filter((b) => b.fig).map((b) => b.fig);
const fills = (card) => card.b.filter((b) => b.fill != null);

describe("clocks phone card", () => {
  it("shows each clock from the page with a box for its digit", () => {
    const card = clocksCard({ code: "4709", read: "hour", lock: 4 }, "en");
    expect(card.d).toBe("ltr");
    expect(card.b[0]).toEqual({ h: "What's the time?" });
    expect(card.b[1].p).toContain("left to right");
    expect(figs(card)).toEqual(["clock-1", "clock-2", "clock-3", "clock-4"]);
    expect(fills(card)).toEqual([1, 2, 3, 4].map((n) => ({ fill: `${n}.`, f: [1], ltr: 1 })));
    // Each clock's boxes right after its drawing.
    const i = card.b.findIndex((b) => b.fig === "clock-2");
    expect(card.b[i + 1].fill).toBe("2.");
  });

  it("defaults as the tool does", () => {
    expect(figs(clocksCard({}, "en"))).toHaveLength(4);
  });

  it("gives hours as written their own number of boxes", () => {
    const s = { code: "1125", read: "asis", lock: 4, seed: 3 };
    const plan = planClocks({ ...s, level: "medium" });
    const card = clocksCard(s, "en");
    expect(fills(card).map((b) => b.f[0])).toEqual(plan.clocks.map((c) => c.text.length));
    expect(card.b[1].p).toContain("as they are written");
  });

  it("one clock for a whole time: a gap for the colon", () => {
    const card = clocksCard({ code: "632", read: "time", lock: 4 }, "en");
    expect(figs(card)).toEqual(["clock-1"]);
    expect(fills(card)).toEqual([{ fill: "", f: [2, 2], ltr: 1 }]);
    expect(card.b[1].p).toContain("06:32");
  });

  it("reads right to left in Hebrew, with the organiser's title and instruction", () => {
    const card = clocksCard({ code: "123", lock: 3, title: "שעונים", instructions: "קראו את השעונים" }, "he");
    expect(card.d).toBe("rtl");
    expect(card.b[0]).toEqual({ h: "שעונים" });
    expect(card.b[1]).toEqual({ p: "קראו את השעונים" });
    expect(clocksCard({ code: "123", lock: 3 }, "he").b[0].h).toBe("מה השעה?");
  });

  it("speaks Spanish left to right in Spanish", () => {
    const card = clocksCard({ code: "123", lock: 3 }, "es");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("¿Qué hora es?");
  });

  it("never holds the code", () => {
    for (const [s, code] of [[{ code: "4709" }, "4709"], [{ code: "0745", read: "time" }, "0745"], [{ code: "8521", read: "asis", level: "hard" }, "8521"]]) {
      const json = JSON.stringify(clocksCard(s, "en"));
      expect(json).not.toContain(code);
      for (const c of planClocks({ read: "hour", level: "medium", ...s }).clocks) expect(json).not.toContain(timeText(c));
    }
  });

  it("is null when the settings have errors", () => {
    expect(clocksCard({ code: "" }, "en")).toBeNull();
    expect(clocksCard({ code: "12" }, "en")).toBeNull(); // a 4-digit lock
    expect(clocksCard({ code: "1399", read: "time" }, "en")).toBeNull();
    expect(clocksCard({ code: "50", read: "asis", lock: 0 }, "en")).toBeNull();
  });

  it("the printed puzzle page marks the clocks it names", () => {
    const vue = readFileSync(new URL("./ClocksTool.vue", import.meta.url), "utf8");
    expect(vue).toContain(":data-fig=\"role === 'puzzle' ? `clock-${k + 1}` : undefined\"");
  });
});
