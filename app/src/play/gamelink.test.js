import { describe, expect, it } from "vitest";
import { buildPlay, gameLink, normAnswer, normCode, openBox, readHash, saltFor, secretsOf, stationLink } from "./gamelink.js";

const event = () => ({
  name: "Desert",
  page: { title: "Desert quest", lang: "en" },
  play: { id: "game1", finale: "You did it!" },
  stations: [
    { type: "letter-maze", title: "Maze", location: "Start", answer: "Under the acacia", opens: "Pouch 1", hints: "Follow the path\nRead the letters" },
    { type: "lock-code", title: "Lock", location: "By the acacia", code: "4955", lockType: "digits", lockDigits: "4", opens: "Pouch 2" },
    { type: "riddle-cards", title: "Last", location: "The well", lockType: "directions", code: "UDLR", opens: "The treasure" },
  ],
});

describe("phone game links", () => {
  it("locks each station's puzzle pages in its own box", async () => {
    const page = { html: "<section class=\"sheet\">maze</section>", w: 794, h: 1121 };
    const built = await buildPlay(event(), { sheets: [[page], [], [page, page]] });
    expect(built.boxes[1]).not.toContain("maze");
    expect((await openBox(built.boxes[0], "", saltFor("game1", 0))).sh).toEqual([page]);
    expect((await openBox(built.boxes[1], "undertheacacia", saltFor("game1", 1))).sh).toBeUndefined();
    expect((await openBox(built.boxes[2], "4955", saltFor("game1", 2))).sh).toHaveLength(2);
  });

  it("compares answers loosely and codes as the lock does", () => {
    expect(normAnswer("  Under the ACACIA! ")).toBe("undertheacacia");
    expect(normAnswer("שָׁלוֹם")).toBe("שלומ");
    expect(normAnswer("מעיין")).toBe(normAnswer("מעיינ"));
    expect(normCode("U D L R", "directions")).toBe("↑↓←→");
    expect(secretsOf({ answer: "spring", code: "777464", lockType: "digits" })).toEqual(["spring", "777464"]);
    expect(secretsOf({})).toEqual([""]);
  });

  it("opens each station only with the answer before it", async () => {
    const built = await buildPlay(event());
    const first = await openBox(built.boxes[0], "", saltFor("game1", 0));
    expect(first).toMatchObject({ ti: "Maze", wh: "Start", h: ["Follow the path", "Read the letters"], an: true, cd: false });

    expect(await openBox(built.boxes[1], "wrong", saltFor("game1", 1))).toBeNull();
    const second = await openBox(built.boxes[1], normAnswer("under the acacia"), saltFor("game1", 1));
    expect(second).toMatchObject({ ti: "Lock", lk: { t: "digits", n: 4 }, an: false, cd: true });

    const after = await openBox(first.a, normAnswer("UNDER the acacia"), saltFor("game1", 1));
    expect(after).toEqual({ o: "Pouch 1", nx: { ti: "Lock", wh: "By the acacia" }, f: null });

    const third = await openBox(built.boxes[2], "4955", saltFor("game1", 2));
    const end = await openBox(third.a, normCode("↑↓←→", "directions"), saltFor("game1", 3));
    expect(end).toMatchObject({ o: "The treasure", nx: null, f: "You did it!" });
  }, 30000);

  it("keeps answers out of the link", async () => {
    const built = await buildPlay(event());
    const link = await gameLink("https://x/play.html", built);
    const read = await readHash(new URL(link).hash);
    expect(read.kind).toBe("game");
    expect(read.data.s).toHaveLength(3);
    const text = JSON.stringify(read.data);
    for (const secret of ["acacia", "4955", "Pouch", "treasure"]) expect([secret, text.includes(secret)]).toEqual([secret, false]);
    expect(link.length).toBeLessThan(3000);
  }, 30000);

  it("makes short links for each station's QR code", async () => {
    const built = await buildPlay(event());
    const link = await stationLink("https://x/play.html", built, 1);
    const read = await readHash(new URL(link).hash);
    expect(read).toMatchObject({ kind: "station", data: { id: "game1", i: 1, n: 3 } });
    expect(link.length).toBeLessThan(900);
  }, 30000);

  it("asks for a start code when there is one", async () => {
    const ev = event();
    ev.play.startCode = "Shalom";
    const built = await buildPlay(ev);
    expect(built.needsStart).toBe(true);
    expect(await openBox(built.boxes[0], "", saltFor("game1", 0))).toBeNull();
    expect(await openBox(built.boxes[0], "shalom", saltFor("game1", 0))).not.toBeNull();
  }, 30000);
});
