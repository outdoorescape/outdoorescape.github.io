import { describe, expect, it } from "vitest";
import { isFull, watchFull } from "./storageFull.js";
import { messageKeys, tIn } from "./i18n.js";
import "./account/messages.js";
import "./account/orgMessages.js";
import "./account/pageMessages.js";
import "./account/adminMessages.js";

const full = () => Object.assign(new Error("full"), { name: "QuotaExceededError" });

function fakeStorage(fail) {
  const data = {};
  return {
    data,
    setItem(k, v) {
      if (fail()) throw full();
      data[k] = String(v);
    },
  };
}

describe("storage full", () => {
  it("knows each browser's name for it", () => {
    expect(isFull(full())).toBe(true);
    expect(isFull({ name: "NS_ERROR_DOM_QUOTA_REACHED" })).toBe(true);
    expect(isFull({ code: 22 })).toBe(true);
    expect(isFull(new TypeError("x"))).toBe(false);
    expect(isFull(null)).toBe(false);
  });

  it("saves as before while there's room", () => {
    const st = fakeStorage(() => false);
    const seen = [];
    watchFull(st, () => seen.push(1));
    st.setItem("a", 1);
    expect(st.data.a).toBe("1");
    expect(seen).toEqual([]);
  });

  it("says so once a minute, and the save still fails", () => {
    let clock = 0;
    const st = fakeStorage(() => true);
    const seen = [];
    watchFull(st, () => seen.push(clock), { now: () => clock });
    expect(() => st.setItem("a", 1)).toThrow("full");
    clock = 30_000;
    expect(() => st.setItem("a", 1)).toThrow("full");
    expect(seen).toEqual([0]);
    clock = 61_000;
    expect(() => st.setItem("a", 1)).toThrow("full");
    expect(seen).toEqual([0, 61_000]);
  });

  it("passes other errors on without a word", () => {
    const st = { setItem() { throw new TypeError("odd"); } };
    const seen = [];
    watchFull(st, () => seen.push(1));
    expect(() => st.setItem("a", 1)).toThrow("odd");
    expect(seen).toEqual([]);
  });
});

describe("Spanish", () => {
  it("has the full-storage message and every account, organiser and admin string", () => {
    expect(tIn("es", "storage.full")).toMatch(/almacenamiento del navegador/);
    const es = new Set(messageKeys("es"));
    const missing = messageKeys("en").filter((k) => /^(acc|accp|org|news|adm|storage)\./.test(k) && !es.has(k));
    expect(missing).toEqual([]);
    expect(tIn("es", "adm.stations", { n: 3 })).toBe("3 estaciones");
  });
});
