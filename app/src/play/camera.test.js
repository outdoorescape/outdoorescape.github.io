import { describe, expect, it } from "vitest";
import { redFilter } from "./camera.js";
import { MESSAGE_COLORS, NOISE_COLORS } from "../tools/redfilter/redfilter.js";

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// A page as the camera sees it: mostly paper, a lot of red noise, a little message.
function page(message) {
  const px = [];
  for (let i = 0; i < 600; i++) px.push([240, 236, 230]);
  NOISE_COLORS.forEach((c) => { for (let i = 0; i < 25; i++) px.push(rgb(c)); });
  for (let i = 0; i < 60; i++) px.push(rgb(message));
  return new Uint8ClampedArray(px.flatMap((p) => [...p, 255]));
}

describe("the phone's red filter", () => {
  it("wipes out the red noise and keeps the message dark", () => {
    for (const shade of Object.values(MESSAGE_COLORS)) {
      const out = redFilter(page(shade), 50);
      const grey = (i) => out[i * 4];
      const msg = 600 + NOISE_COLORS.length * 25;
      expect(grey(msg)).toBeLessThan(40);
      // every noise colour ends up much lighter than the message
      NOISE_COLORS.forEach((_, j) => expect(grey(600 + j * 25)).toBeGreaterThan(grey(msg) + 120));
      expect(grey(0)).toBe(255);
      expect(out[msg * 4 + 1]).toBe(out[msg * 4]);
    }
  });
});
