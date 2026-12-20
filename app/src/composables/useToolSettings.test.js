import { afterEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";

const store = new Map();
vi.stubGlobal("localStorage", {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
});
vi.stubGlobal("document", { documentElement: {}, title: "" });
const { lang } = await import("../i18n.js");
const { useToolSettings } = await import("./useToolSettings.js");

const EXAMPLES = { he: { message: "מעיין", size: 5 }, en: { message: "SPRING", size: 5 } };

describe("tool settings", () => {
  afterEach(() => store.clear());

  it("swaps an untouched example for the new language's, and keeps what was typed", async () => {
    lang.value = "en";
    const a = useToolSettings("t.a", () => ({ ...EXAMPLES[lang.value], title: "" }));
    const b = useToolSettings("t.b", () => ({ ...EXAMPLES[lang.value] }));
    b.s.message = "Well";
    lang.value = "he";
    await nextTick();
    expect(a.s.message).toBe("מעיין");
    expect(b.s.message).toBe("Well");
    lang.value = "en";
    await nextTick();
    expect(a.s.message).toBe("SPRING");
  });
});
