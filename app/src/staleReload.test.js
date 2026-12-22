import { describe, expect, it } from "vitest";
import { shouldReload } from "./staleReload.js";

describe("reloading a page left open across a deploy", () => {
  it("reloads once, not again within a minute, and never offline", () => {
    const now = 1_000_000;
    expect(shouldReload({ now, last: 0 })).toBe(true);
    expect(shouldReload({ now, last: now - 5_000 })).toBe(false);
    expect(shouldReload({ now, last: now - 120_000 })).toBe(true);
    expect(shouldReload({ now, last: 0, online: false })).toBe(false);
  });
});
