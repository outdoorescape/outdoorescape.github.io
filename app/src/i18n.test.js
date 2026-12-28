import { describe, expect, it } from "vitest";
// Only i18n.js: messageKeys also counts keys other modules add when imported.
import { messageKeys, tIn } from "./i18n.js";

describe("Spanish interface strings", () => {
  it("translates every key of the studio's own table", () => {
    const es = new Set(messageKeys("es"));
    const missing = messageKeys("en").filter((k) => !es.has(k));
    expect(missing).toEqual([]);
  });
  it("keeps functions of params, with Spanish plurals", () => {
    expect(tIn("es", "impose.pill", { pages: 1 })).toBe("1 página A4");
    expect(tIn("es", "impose.pill", { pages: 3 })).toBe("3 páginas A4");
    expect(tIn("es", "problem.small-windows", { windowMm: 2.5 })).toContain("2,5 mm");
  });
});
