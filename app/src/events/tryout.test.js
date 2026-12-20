import { describe, expect, it } from "vitest";
import { prepareTry, readTry, tryGameId } from "./tryout.js";
import { openBox, saltFor } from "../play/gamelink.js";

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
};
const event = () => ({
  name: "Desert",
  page: { lang: "en" },
  play: { id: "abc123" },
  stations: [
    { type: "letter-maze", answer: "under the acacia", opens: "Pouch 1" },
    { type: "lock-code", code: "4955", lockType: "digits", lockDigits: "4", opens: "Pouch 2" },
  ],
});

describe("trying a game in the studio", () => {
  it("keeps a playable copy under its own id, with the tester's notes", async () => {
    const storage = memory();
    storage.setItem("outdoorescape.play.try-abc123", "old progress");
    const url = await prepareTry(event(), { base: "https://x.org/play.html#old", storage });
    expect(url).toBe("https://x.org/play.html?try=abc123");
    expect(storage.getItem("outdoorescape.play.try-abc123")).toBeNull();
    const game = readTry("?try=abc123", storage);
    expect(game.meta.id).toBe(tryGameId("abc123"));
    expect(game.test[1]).toMatchObject({ code: "4955", lock: "digits" });
    const st = await openBox(game.boxes[1], "undertheacacia", saltFor(game.meta.id, 1));
    expect(st).toBeTruthy();
    expect(readTry("?try=../x", storage)).toBeNull();
    expect(readTry("?g=abc", storage)).toBeNull();
  }, 30000);
});
