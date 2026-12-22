import { describe, expect, it } from "vitest";
import { waitUntilLive } from "./live.js";

const site = (answers) => {
  const asked = [];
  const fetchFn = async (url) => {
    asked.push(url);
    const [status, text] = answers.shift() ?? [200, "new"];
    return { ok: status === 200, text: async () => text };
  };
  return { asked, fetchFn };
};
const now = { sleep: async () => {} };

describe("waiting for the site to serve a publish", () => {
  it("waits through not-found and the old version, asking afresh each time", async () => {
    const { asked, fetchFn } = site([[404, ""], [200, "old"], [200, "new"]]);
    expect(await waitUntilLive({ url: "https://g/x/game.json", text: "new" }, { ...now, fetchFn })).toBe(true);
    expect(asked).toHaveLength(3);
    expect(new Set(asked).size).toBe(3);
    expect(asked[0]).toMatch(/^https:\/\/g\/x\/game\.json\?live=\d+-1$/);
  });

  it("gives up after a while, or when told to", async () => {
    const fetchFn = async () => ({ ok: false, text: async () => "" });
    expect(await waitUntilLive({ url: "u", text: "new" }, { ...now, fetchFn, timeout: 5 })).toBe(false);
    expect(await waitUntilLive({ url: "u", text: "new" }, { ...now, fetchFn, stop: () => true })).toBe(false);
  });
});
