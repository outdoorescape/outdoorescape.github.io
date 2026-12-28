import { describe, expect, it } from "vitest";
import { planTrickText, tiltBands } from "./tricktext.js";

describe("trick text", () => {
  it("keeps the message's lines and says when it won't work", () => {
    expect(planTrickText({ message: " look \n\n under the bench " }).lines).toEqual(["look", "under the bench"]);
    expect(planTrickText({ message: "" }).problems[0].code).toBe("tt-no-message");
    expect(planTrickText({ message: "x".repeat(41) }).problems[0].code).toBe("tt-too-long");
    expect(planTrickText({ message: "a\nb\nc\nd\ne\nf\ng" }).problems[0].code).toBe("tt-too-many-lines");
    expect(planTrickText({ message: "a much longer line here", mode: "tilt" }).problems[0].code).toBe("tt-tilt-long");
    expect(planTrickText({ message: "a much longer line here", mode: "mirror" }).problems).toEqual([]);
  });

  it("shares the page between the tilted lines, stretching the letters many times", () => {
    const b = tiltBands({ lines: ["UNDER", "THE BENCH"], width: 120, height: 180 });
    expect(b).toHaveLength(2);
    expect(b[1].y).toBeCloseTo(b[0].band + 8);
    expect(b[0].band * 2 + 8).toBeCloseTo(180);
    for (const x of b) {
      expect(x.w).toBeLessThanOrEqual(120);
      expect(x.stretch).toBeGreaterThanOrEqual(9.99);
    }
  });

  it("gets harder: no spaces, lines taking turns, longer stripes", () => {
    expect(planTrickText({ message: "under the\nbig bench", mode: "mirror", level: "medium" }).lines).toEqual(["underthe", "bigbench"]);
    expect(planTrickText({ message: "a\nb\nc", mode: "mirror", level: "hard" }).looks).toEqual(["mirror", "flip", "mirror"]);
    expect(planTrickText({ message: "a b", mode: "tilt", level: "hard" }).lines).toEqual(["a b"]);
    const [easy] = tiltBands({ lines: ["BENCH"], width: 200, height: 100 });
    const [hard] = tiltBands({ lines: ["BENCH"], width: 200, height: 100, stretch: 24 });
    expect(hard.stretch).toBeCloseTo(24);
    expect(hard.w).toBeLessThan(easy.w);
  });
});

describe("Spanish", () => {
  it("has a Spanish sample that stretches well", async () => {
    const { TRICKTEXT_DEFAULTS } = await import("./tricktext.js");
    for (const mode of ["mirror", "flip", "tilt"]) {
      expect(planTrickText({ message: TRICKTEXT_DEFAULTS.es.message, mode, level: "medium" }).problems).toEqual([]);
    }
    expect(planTrickText({ message: TRICKTEXT_DEFAULTS.es.message, mode: "tilt" }).lines).toEqual(["DEBAJO", "DEL BANCO"]);
  });
});
