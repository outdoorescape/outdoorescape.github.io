import { describe, it, expect } from "vitest";
import { sliderOf } from "./phonePuzzles.js";
import { planSlider } from "../tools/slider/slider.js";
import { sliderDefaults } from "../tools/slider/defaults.js";

const of = (s) => () => ({ ...sliderDefaults("en"), ...s });

describe("the slider decoder on the phone", () => {
  it("draws the card and the strip as segments, with a place for each stop", () => {
    const sl = sliderOf({ type: "slider" }, of({ phone: true }));
    const plan = planSlider({ message: "4721", extra: 6, seed: 1 });
    expect(sl.v).toBe("s");
    expect(sl.card.count).toBe(4);
    expect(sl.strip.ink).toEqual(plan.slider);
    expect(sl.k).toBe(plan.slider.length - 3);
  });

  it("cuts Hebrew into fragments, and the window slider into halves", () => {
    expect(sliderOf({ type: "slider" }, of({ phone: true, message: "שלום" })).v).toBe("f");
    const w = sliderOf({ type: "slider" }, of({ phone: true, variant: "window", message: "OPEN" }));
    expect(w.v).toBe("w");
    expect(w.card.part).toBe("top");
    expect(w.strip.part).toBe("bottom");
  });

  it("is only there when chosen, and with a message", () => {
    expect(sliderOf({ type: "slider" }, of({ phone: false }))).toBeNull();
    expect(sliderOf({ type: "slider" }, of({ phone: true, message: "" }))).toBeNull();
    expect(sliderOf({ type: "wheel" }, of({ phone: true }))).toBeNull();
  });
});
