// Every message module, loaded together: each English key has a Spanish one
// and a Hebrew one, so no screen falls back to English unnoticed.
import { describe, it, expect } from "vitest";
import { messageKeys } from "./i18n.js";

const modules = import.meta.glob(["./**/*messages.js", "./**/*Messages.js", "!./**/*.test.js"], { eager: true });

describe("message tables", () => {
  it("loads the message modules", () => {
    expect(Object.keys(modules).length).toBeGreaterThan(40);
  });
  for (const code of ["es", "he"]) {
    it(`has every English key in ${code}`, () => {
      const have = new Set(messageKeys(code));
      expect(messageKeys("en").filter((k) => !have.has(k))).toEqual([]);
    });
  }
});
