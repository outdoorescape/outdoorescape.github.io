import { describe, expect, it } from "vitest";
import { qrPath } from "./qr.js";

describe("qr codes", () => {
  it("grows with the text and keeps a quiet zone", () => {
    const small = qrPath("https://outdoorescape.github.io/play.html");
    const big = qrPath("https://outdoorescape.github.io/play.html#q=" + "x".repeat(600));
    expect(small.size).toBe(small.modules + 8);
    expect(big.modules).toBeGreaterThan(small.modules);
    expect(small.path.startsWith("M4 4h1v1h-1z")).toBe(true); // the top-left finder pattern
  });
});
