import { describe, expect, it } from "vitest";
import { prepareTry, readTry, shortTry, tryGameId } from "./tryout.js";
import { keepTry } from "../play/trymode.js";
import { openBox, readHash, saltFor } from "../play/gamelink.js";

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
  it("drops other games' try-outs, so they don't fill the browser's storage", async () => {
    // Like localStorage: its keys are its own properties.
    const studio = Object.defineProperties({}, {
      getItem: { value(k) { return Object.hasOwn(this, k) ? this[k] : null; } },
      setItem: { value(k, v) { this[k] = String(v); } },
      removeItem: { value(k) { delete this[k]; } },
    });
    studio.setItem("outdoorescape.try.other1", "{}");
    studio.setItem("outdoorescape.play.try-other1", "{}");
    studio.setItem("outdoorescape.event.e1", "{}");
    await prepareTry(event(), { base: "https://x.org/play.html", storage: studio });
    expect(studio.getItem("outdoorescape.try.other1")).toBeNull();
    expect(studio.getItem("outdoorescape.play.try-other1")).toBeNull();
    expect(studio.getItem("outdoorescape.event.e1")).toBe("{}");
    expect(readTry("?try=abc123", studio)).not.toBeNull();
  });

  it("keeps a playable copy under its own id, with the tester's notes", async () => {
    const storage = memory();
    storage.setItem("outdoorescape.play.try-abc123", "old progress");
    const url = await prepareTry(event(), { base: "https://x.org/play.html#old", storage });
    expect(url.split("#")[0]).toBe("https://x.org/play.html?try=abc123");
    expect(storage.getItem("outdoorescape.play.try-abc123")).toBeNull();
    const game = readTry("?try=abc123", storage);
    expect(game.meta.id).toBe(tryGameId("abc123"));
    expect(game.test[1]).toMatchObject({ code: "4955", lock: "digits" });
    const st = await openBox(game.boxes[1], "undertheacacia", saltFor(game.meta.id, 1), game.meta.it);
    expect(st).toBeTruthy();
    expect(readTry("?try=../x", storage)).toBeNull();
    expect(readTry("?g=abc", storage)).toBeNull();
  }, 30000);

  it("opens on another device from the link alone, with the notes but not the puzzle pages", async () => {
    const sheets = [[{ html: "<div class='sheet'>maze</div>", w: 400, h: 560 }], []];
    const url = await prepareTry(event(), { base: "https://x.org/play.html", storage: memory(), sheets, css: ".sheet{}" });
    const got = await readHash(url.slice(url.indexOf("#")));
    expect(got.kind).toBe("game");
    expect(got.data.id).toBe(tryGameId("abc123"));
    expect(got.data.tn[1]).toMatchObject({ code: "4955" });
    const first = await openBox(got.data.s[0], "", saltFor(got.data.id, 0), got.data.it);
    expect(first.ti).toBeDefined();
    expect(first.sh).toBeUndefined();
  });

  it("leaves the try-out, puzzle pages and all, for a short link a phone then keeps", async () => {
    const storage = memory();
    const sheets = [[{ html: "<div class='sheet'>maze</div>", w: 400, h: 560 }], []];
    await prepareTry(event(), { base: "https://x.org/play.html", storage, sheets, css: ".sheet{}" });
    let sent;
    const out = await shortTry("abc123", { base: "https://x.org/play.html?try=old#t=x", storage, send: async (game) => ((sent = game), { id: "k3x9p2q8w1z0", expires: 5 }) });
    expect(out).toEqual({ url: "https://x.org/play.html?try=k3x9p2q8w1z0", expires: 5 });
    expect(sent.css).toBe(".sheet{}");
    expect(sent.test[1]).toMatchObject({ code: "4955" });
    // Like localStorage: its keys are its own properties.
    const phone = Object.defineProperties({}, {
      getItem: { value(k) { return Object.hasOwn(this, k) ? this[k] : null; } },
      setItem: { value(k, v) { this[k] = String(v); } },
      removeItem: { value(k) { delete this[k]; } },
    });
    phone.setItem("outdoorescape.try.older", "{}");
    expect(keepTry("k3x9p2q8w1z0", sent, phone)).toBe(true);
    expect(phone.getItem("outdoorescape.try.older")).toBeNull();
    expect(readTry("?try=k3x9p2q8w1z0", phone).css).toBe(".sheet{}");
  });
});
