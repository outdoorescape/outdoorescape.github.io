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

describe("undo and redo", () => {
  afterEach(() => {
    store.clear();
    vi.useRealTimers();
  });

  it("takes back a change, brings it back, and undoes a reset", async () => {
    vi.useFakeTimers();
    const h = useToolSettings("t.u", { word: "A", list: [1] });
    expect(h.canUndo.value).toBe(false);
    h.s.word = "AB";
    await nextTick();
    h.s.word = "ABC";
    await nextTick();
    vi.advanceTimersByTime(700);
    h.s.list.push(2);
    await nextTick();
    vi.advanceTimersByTime(700);
    expect(h.canUndo.value).toBe(true);
    h.undo();
    await nextTick();
    expect(h.s.list).toEqual([1]);
    expect(h.s.word).toBe("ABC");
    h.undo();
    await nextTick();
    expect(h.s.word).toBe("A"); // quick typing is one step
    expect(h.canUndo.value).toBe(false);
    h.redo();
    h.redo();
    await nextTick();
    vi.advanceTimersByTime(700);
    expect(h.s).toEqual({ word: "ABC", list: [1, 2] });
    expect(h.canRedo.value).toBe(false);
    h.reset();
    await nextTick();
    expect(h.s).toEqual({ word: "A", list: [1] });
    h.undo();
    await nextTick();
    expect(h.s).toEqual({ word: "ABC", list: [1, 2] });
  });

  it("forgets what was undone once something new is changed", async () => {
    vi.useFakeTimers();
    const h = useToolSettings("t.v", { n: 1 });
    h.s.n = 2;
    await nextTick();
    h.undo();
    await nextTick();
    expect(h.s.n).toBe(1);
    expect(h.canRedo.value).toBe(true);
    h.s.n = 5;
    await nextTick();
    vi.advanceTimersByTime(700);
    expect(h.canRedo.value).toBe(false);
  });
});
