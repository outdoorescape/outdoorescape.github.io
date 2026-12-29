import { describe, expect, it } from "vitest";
import { fixSecrets } from "../locks/geo.js";
import { PIECE_ITER, pieceLink, pieceSalt, readPiece, answerTries, arriveSalt, buildPlay, cameraOf, morseOf, wheelOf, gameLink, normAnswer, normCode, openBox, newReleaseCode, readHash, readRelease, releaseLink, releaseSalt, saltFor, secretsOf, stationLink, keyStation, openerOf, warmUps, stationLabels, eventLabels } from "./gamelink.js";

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
  it("puts a warm-up on a side branch: it opens with its main station and leads nowhere", async () => {
    const ev = event();
    ev.stations.splice(1, 0, { type: "riddle-cards", title: "Warm-up", location: "The queue", answer: "camel", warmup: true });
    const built = await buildPlay(ev);
    expect(built.meta.wu).toEqual([1]);
    // The warm-up opens together with the maze above it (no start code), not with its answer.
    expect(await openBox(built.boxes[1], "undertheacacia", saltFor("game1", 1))).toBeNull();
    const warm = await openBox(built.boxes[1], "", saltFor("game1", 1));
    expect(warm).toMatchObject({ ti: "Warm-up" });
    const next = await openBox(built.boxes[2], "undertheacacia", saltFor("game1", 2));
    expect(next).toMatchObject({ ti: "Lock" });
    // Solving the warm-up says well done and opens nothing.
    expect(await openBox(warm.a, "camel", saltFor("game1", 2))).toEqual({ o: "", nx: null, f: "", w: 1 });
    // The maze points on to the lock, past the warm-up.
    const first = await openBox(built.boxes[0], "", saltFor("game1", 0));
    expect((await openBox(first.a, "undertheacacia", saltFor("game1", 1))).nx).toMatchObject({ ti: "Lock" });
  }, 60000);

  it("calls warm-ups after the main station they go with: 2א 2ב", () => {
    // Station 1 with two warm-ups under it, station 2 with one; one at the top goes with station 1.
    expect(stationLabels(5, [1, 2, 4], "he")).toEqual(["1", "1א", "1ב", "2", "2א"]);
    expect(stationLabels(4, [0, 2], "en")).toEqual(["1a", "1", "1b", "2"]);
    expect(stationLabels(3, [])).toEqual(["1", "2", "3"]);
    expect(stationLabels(4, [0, 2], "es")).toEqual(["1a", "1", "1b", "2"]);
    const spanish = { page: { lang: "es" }, stations: [{}, { warmup: true }, { warmup: true }, {}] };
    expect(eventLabels(spanish, "he")).toEqual(["1", "1a", "1b", "2"]);
    expect(eventLabels({ ...spanish, page: { lang: "he" } }, "es")).toEqual(["1", "1א", "1ב", "2"]);
    expect(normAnswer("El ÁRBOL solitario")).toBe(normAnswer("el arbol solitario"));
  });

  it("finds the station whose answer opens each one, skipping warm-ups", () => {
    const warm = warmUps([{}, { warmup: true }, { warmup: true }, {}]);
    expect(warm).toEqual([1, 2]);
    expect([0, 1, 2, 3].map((i) => keyStation(warm, i))).toEqual([-1, 0, 0, 0]);
    expect([0, 1, 2, 3].map((i) => openerOf(4, warm, i))).toEqual([-1, -1, -1, 0]);
    expect(keyStation(warmUps([{ warmup: true }, {}]), 1)).toBe(-1);
    // A game of warm-ups only has no route to branch from: they count as main.
    expect(warmUps([{ warmup: true }])).toEqual([]);
  });

  it("keeps the place in a GPS station only for hot and cold", async () => {
    const ev = event();
    ev.stations[1] = { type: "lock-code", title: "Spring", lockType: "gps", place: "29.786912, 34.988437", radius: 40, opens: "Pouch 2" };
    const open = async () => openBox((await buildPlay(ev)).boxes[1], "undertheacacia", saltFor("game1", 1));
    expect((await open()).hc).toBeUndefined();
    ev.stations[1].hotCold = true;
    expect((await open()).hc).toEqual({ la: 29.78691, lo: 34.98844, r: 40 });
  }, 30000);

  it("keeps a station's challenge shut until the players reach its place", async () => {
    const ev = event();
    ev.stations[1] = { ...ev.stations[1], arrive: true, arriveAt: "29.786912, 34.988437", arriveRadius: 25, playText: "Count the palms" };
    const built = await buildPlay(ev);
    const outer = await openBox(built.boxes[1], "undertheacacia", saltFor("game1", 1));
    // Before arriving: where to go and the way there, not the challenge.
    expect(outer).toMatchObject({ i: 1, ti: "Lock", wh: "By the acacia", ar: { p: { la: 29.78691, lo: 34.98844, r: 25 } } });
    expect(outer.tx).toBeUndefined();
    expect(outer.a).toBeUndefined();
    const at = (lat, lon) => fixSecrets({ lat, lon, accuracy: 8 }, outer.ar.g);
    const tryAt = async (lat, lon) => {
      for (const key of at(lat, lon)) {
        const inner = await openBox(outer.in, key, arriveSalt("game1", 1));
        if (inner) return inner;
      }
      return null;
    };
    // A kilometre away it stays shut; at the place the challenge opens.
    expect(await tryAt(29.796, 34.988437)).toBeNull();
    const inner = await tryAt(29.78693, 34.98845);
    expect(inner).toMatchObject({ ti: "Lock", tx: "Count the palms", cd: true });
    // Without "show the way", the place isn't in the station.
    ev.stations[1].arriveShow = false;
    const hidden = await openBox((await buildPlay(ev)).boxes[1], "undertheacacia", saltFor("game1", 1));
    expect(hidden.ar.p).toBeUndefined();
  }, 60000);

  it("keeps a station's challenge shut until the organisers' code opens it", async () => {
    const ev = event();
    ev.stations[1] = { ...ev.stations[1], release: true, releaseCode: "40718", playText: "Count the palms" };
    const built = await buildPlay(ev);
    const outer = await openBox(built.boxes[1], "undertheacacia", saltFor("game1", 1));
    expect(outer).toMatchObject({ i: 1, ti: "Lock", wh: "By the acacia", rl: 1 });
    expect(outer.tx).toBeUndefined();
    expect(await openBox(outer.in, "40719", releaseSalt("game1", 1))).toBeNull();
    expect(await openBox(outer.in, "40718", releaseSalt("game1", 1))).toMatchObject({ tx: "Count the palms" });
    // The QR code's link carries the station and the code.
    const link = releaseLink("https://x/play.html", "game1", 1, "40718");
    expect(link).toBe("https://x/play.html#open=game1.2.40718");
    expect(readRelease(new URL(link).hash)).toEqual({ id: "game1", i: 1, code: "40718" });
    expect(readRelease("#g=abc")).toBeNull();
    expect(newReleaseCode()).toMatch(/^\d{5}$/);
    expect(outer.nf).toBeUndefined();
    // Hidden in an NFC tag: the phone is told to look for the tag.
    ev.stations[1].nfc = true;
    const tagged = await openBox((await buildPlay(ev)).boxes[1], "undertheacacia", saltFor("game1", 1));
    expect(tagged).toMatchObject({ rl: 1, nf: 1 });
    expect(tagged.nt).toBeUndefined();
    // A tag already in place opens it by its serial number, and the code still does.
    ev.stations[1].nfcTags = [{ key: "tag:04a23b9c1180", label: "Black Widow 6b" }];
    const placed = await openBox((await buildPlay(ev)).boxes[1], "undertheacacia", saltFor("game1", 1));
    expect(placed).toMatchObject({ nf: 1, nt: 1 });
    expect(await openBox(placed.in, "tag:04a23b9c1180", releaseSalt("game1", 1))).toMatchObject({ tx: "Count the palms" });
    expect(await openBox(placed.in, "tag:04a23b9c1181", releaseSalt("game1", 1))).toBeNull();
    expect(await openBox(placed.in, "40718", releaseSalt("game1", 1))).toMatchObject({ tx: "Count the palms" });
  }, 60000);

  it("locks each piece of a tag hunt with its tag", async () => {
    const ev = event();
    ev.stations[1] = { ...ev.stations[1], type: "tag-hunt", tagHunt: { pieces: [{ code: "123456" }, { code: "654321", tags: [{ key: "tag:04a2", label: "Gate" }] }, {}] } };
    const settings = (st) => (st.type === "tag-hunt" ? { code: "472", marks: "🌲 🪨 💧", phone: true } : {});
    const built = await buildPlay(ev, { settingsOf: settings });
    const outer = await openBox(built.boxes[1], "undertheacacia", saltFor("game1", 1));
    expect(outer.th).toMatchObject({ m: ["🌲", "🪨", "💧"], nt: 1 });
    expect(outer.th.dm).toBeUndefined();
    expect(outer.th.p[2]).toBe(""); // no tag yet
    const open = (k, secret) => openBox(outer.th.p[k], secret, pieceSalt("game1", 1, k), PIECE_ITER);
    expect(await open(0, "123456")).toEqual({ v: "4" });
    expect(await open(0, "654321")).toBeNull();
    expect(await open(1, "tag:04a2")).toEqual({ v: "7" });
    expect(await open(1, "654321")).toEqual({ v: "7" });
    // The tag's link names the game, the station, the piece and its code.
    const link = pieceLink("https://x/play.html", "game1", 1, 0, "123456");
    expect(link).toBe("https://x/play.html#piece=game1.2.1.123456");
    expect(readPiece(new URL(link).hash)).toEqual({ id: "game1", i: 1, k: 0, code: "123456" });
    expect(readPiece("#open=game1.2.12345")).toBeNull();
    // Played on paper: the printed card and cards, no hunt on the phone.
    const paper = await buildPlay(ev, { settingsOf: (st) => ({ ...settings(st), phone: false }) });
    expect((await openBox(paper.boxes[1], "undertheacacia", saltFor("game1", 1))).th).toBeUndefined();
  }, 60000);

  it("tries the whole typed message, then runs of its words", async () => {
    expect(answerTries("חפשו מתחת לשיטה")).toEqual(["חפשומתחתלשיטה", "חפשומתחת", "מתחתלשיטה", "חפשו", "מתחת", "לשיטה"]);
    expect(answerTries("  ")).toEqual([]);
    expect(answerTries("a b c d e f g h i j k l", 10)).toHaveLength(10);
    // the decoded message opens a station whose answer is part of it
    const built = await buildPlay(event());
    let opened = null;
    for (const t of answerTries("Look under the acacia!")) opened ||= await openBox(built.boxes[1], t, saltFor("game1", 1));
    expect(opened).not.toBeNull();
  }, 30000);

  it("locks a Morse station's signals in its box, never its letters", async () => {
    const ev = event();
    ev.stations[1] = { id: "m", type: "codes", title: "Signals", answer: "SOS", opens: "Pouch 2" };
    const settingsOf = (st) => (st.id === "m" ? { code: "morse", message: "SOS\nhi" } : {});
    expect(morseOf(ev.stations[1], settingsOf)).toEqual([["...", "---", "..."], ["....", ".."]]);
    expect(morseOf(ev.stations[1], () => ({ code: "braille", message: "SOS" }))).toBeNull();
    expect(morseOf({ type: "symbols" }, settingsOf)).toBeNull();
    const built = await buildPlay(ev, { settingsOf });
    const st = await openBox(built.boxes[1], "undertheacacia", saltFor("game1", 1));
    expect(st.mo).toEqual([["...", "---", "..."], ["....", ".."]]);
    expect(JSON.stringify(st)).not.toContain("SOS");
  });

  it("locks what the camera shows in the box: the red filter, or the grille's windows", async () => {
    const ev = event();
    ev.stations[1] = { id: "g", type: "camera-grille", title: "Poster", answer: "BENCH", opens: "Pouch 2" };
    ev.stations[2] = { id: "r", type: "red-filter", title: "Red", answer: "x" };
    const settings = { g: { message: "BENCH", seed: 2 }, r: { phone: true } };
    const settingsOf = (st) => settings[st.id] || {};
    expect(cameraOf(ev.stations[2], settingsOf)).toEqual({ k: "r" });
    expect(cameraOf(ev.stations[2], () => ({ phone: false }))).toBeNull();
    expect(cameraOf({ type: "symbols" }, settingsOf)).toBeNull();
    // Never edited, so nothing saved: the example the poster prints.
    const fresh = { type: "camera-grille" };
    expect(cameraOf(fresh, () => ({}), "he")).toEqual(cameraOf(fresh, () => ({ message: "מתחת לספסל" })));
    expect(cameraOf(fresh, () => ({}), "en")).toEqual(cameraOf(fresh, () => ({ message: "Under the bench" })));
    expect(cameraOf(fresh, () => ({ message: "" }))).toBeNull();
    expect(morseOf({ type: "codes" }, () => ({}), "en")).toEqual(morseOf({ type: "codes" }, () => ({ message: "Look under the rock" })));
    // A Spanish game prints the Spanish example; a language without one, the English.
    expect(morseOf({ type: "codes" }, () => ({}), "es")).toEqual(morseOf({ type: "codes" }, () => ({ message: "Buscad bajo la roca" })));
    expect(morseOf({ type: "codes" }, () => ({}), "fr")).toEqual(morseOf({ type: "codes" }, () => ({ message: "Look under the rock" })));
    const sheets = [[], [{ html: "<p>poster</p>", w: 210, h: 297 }]];
    const built = await buildPlay(ev, { settingsOf, sheets });
    const st = await openBox(built.boxes[1], "undertheacacia", saltFor("game1", 1));
    expect(st.cm).toMatchObject({ k: "g", n: 5 });
    // the poster is out in the street, not on the screen
    expect(st.sh).toBeUndefined();
    expect(st.cm.w).toHaveLength(5);
    expect(JSON.stringify(st)).not.toContain("BENCH");
  });

  it("gives a station put on the phone from the overview what its editor starts with", async () => {
    const ev = event();
    ev.stations[1] = { id: "j", type: "jumble", title: "Words", answer: "x", opens: "Pouch 2" };
    ev.stations[2] = { id: "w", type: "wheel", title: "Wheel", answer: "x" };
    // Never opened: only the overview's phone choice is saved.
    const settingsOf = (st) => (st.id === "j" || st.id === "w" ? { phone: true } : {});
    const built = await buildPlay(ev, { settingsOf });
    const st = await openBox(built.boxes[1], "undertheacacia", saltFor("game1", 1));
    expect(st.pc.b.length).toBeGreaterThan(0);
    const wheel = await openBox(built.boxes[2], "x", saltFor("game1", 2));
    expect(wheel.cw).toBeDefined();
  });

  it("names the phone stations a link can't show, as their drawings come from the printed pages", async () => {
    const ev = event();
    ev.stations[1] = { id: "s", type: "symbols", title: "Signs", answer: "x", opens: "Pouch 2" };
    const settingsOf = (st) => (st.id === "s" ? { phone: true } : {});
    expect((await buildPlay(ev, { settingsOf })).bare).toEqual([1]);
    // A published game carries its pages: the phone shows them, nothing missing.
    const sheets = [[], [{ html: "<p>page</p>", w: 148, h: 210 }]];
    expect((await buildPlay(ev, { settingsOf, sheets })).bare).toEqual([]);
    // On paper, it's printed: nothing missing either.
    expect((await buildPlay(ev, { settingsOf: () => ({}) })).bare).toEqual([]);
  });

  it("opens a compass station with the directions faced, as the phone enters them", async () => {
    const ev = event();
    ev.stations[1] = { type: "lock-code", title: "Compass", lockType: "compass", code: "N SE W", lockDigits: "3", opens: "Pouch 2" };
    const built = await buildPlay(ev);
    const st = await openBox(built.boxes[1], "undertheacacia", saltFor("game1", 1));
    expect(st).toMatchObject({ cd: true, lk: { t: "compass", n: 3 } });
    expect(await openBox(st.a, normCode("↑↘←", "compass"), saltFor("game1", 2))).toMatchObject({ o: "Pouch 2" });
    expect(await openBox(st.a, normCode("↑↘→", "compass"), saltFor("game1", 2))).toBeNull();
  });

  it("opens a GPS station at its place, and with the fallback answer", async () => {
    const ev = event();
    ev.stations[1] = { type: "lock-code", title: "Spring", lockType: "gps", place: "29.7869, 34.9884", radius: 25, answer: "backup", opens: "Pouch 2" };
    const built = await buildPlay(ev);
    const st = await openBox(built.boxes[1], "undertheacacia", saltFor("game1", 1));
    expect(st.gp).toEqual({ a: expect.any(Number), o: expect.any(Number) });
    expect(JSON.stringify(st)).not.toContain("29.78");
    const tryAt = async (lat, lon) => {
      for (const k of fixSecrets({ lat, lon, accuracy: 8 }, st.gp)) if (await openBox(st.a, k, saltFor("game1", 2))) return k;
      return null;
    };
    const key = await tryAt(29.78695, 34.98845);
    expect(key).toMatch(/^@/);
    expect(await tryAt(29.79, 34.9884)).toBeNull();
    // The station after it opens with the same square, or the fallback answer.
    expect(await openBox(built.boxes[2], key, saltFor("game1", 2))).toMatchObject({ ti: "Last" });
    expect(await openBox(built.boxes[2], "backup", saltFor("game1", 2))).toMatchObject({ ti: "Last" });
  }, 30000);

  it("tells where a key lock's key waits, and what a box holds", async () => {
    const ev = event();
    ev.stations.forEach((s, k) => (s.id = `s${k}`));
    ev.stations[2] = { ...ev.stations[2], id: "s2", lockType: "key", keyAt: "s0", code: "" };
    const built = await buildPlay(ev);
    const first = await openBox(built.boxes[0], "", saltFor("game1", 0));
    expect(await openBox(first.a, "undertheacacia", saltFor("game1", 1))).toMatchObject({ o: "Pouch 1", k: [3] });
    const last = await openBox(built.boxes[2], "4955", saltFor("game1", 2));
    expect(last.ky).toEqual({ n: 1, ti: "Maze" });
    expect(last.lk).toMatchObject({ t: "key" });
  });

  it("lets a picture puzzle be answered by tapping its picture", async () => {
    const ev = event();
    ev.stations[0] = { id: "a1", type: "shadows", title: "Shadows", location: "Start", answer: "Under the acacia", opens: "Pouch 1" };
    const settingsOf = (st) => (st.type === "shadows" ? { answer: "tree" } : {});
    const built = await buildPlay(ev, { settingsOf });
    const first = await openBox(built.boxes[0], "", saltFor("game1", 0));
    expect(first.pk).toHaveLength(6);
    expect(first.pk.map((p) => p.n)).toContain("tree");
    expect(first.pk[0].n).not.toBe("tree");
    expect(first.an).toBe(true);
    // The picture's name opens what follows, and the next station, as the answer does.
    expect(await openBox(first.a, normAnswer("tree"), saltFor("game1", 1))).toMatchObject({ o: "Pouch 1" });
    expect(await openBox(first.a, normAnswer("flowers"), saltFor("game1", 1))).toBeNull();
    expect(await openBox(built.boxes[1], "tree", saltFor("game1", 1))).toMatchObject({ ti: "Lock" });
    expect(await openBox(built.boxes[1], "undertheacacia", saltFor("game1", 1))).toMatchObject({ ti: "Lock" });
  }, 20000);

  it("opens the phone game with the game's story", async () => {
    const ev = { ...event(), story: "bunny" };
    expect((await buildPlay(ev)).meta.in).toContain("cheeky bunny");
  });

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

  it("tells a scanned station which stations are warm-ups", async () => {
    const ev = event();
    ev.stations[1].warmup = true;
    const built = await buildPlay(ev);
    const read = await readHash(new URL(await stationLink("https://x/play.html", built, 2)).hash);
    expect(read.data.wu).toEqual([1]);
  }, 30000);

  it("asks for a start code when there is one", async () => {
    const ev = event();
    ev.play.startCode = "Shalom";
    const built = await buildPlay(ev);
    expect(built.needsStart).toBe(true);
    expect(await openBox(built.boxes[0], "", saltFor("game1", 0))).toBeNull();
    expect(await openBox(built.boxes[0], "shalom", saltFor("game1", 0))).not.toBeNull();
  }, 30000);

  it("checks a GPS station's answer without letting it open the next station, when there's a backup code", async () => {
    const { answerCheck, secretsOf } = await import("./gamelink.js");
    const st = { type: "codes", lockType: "gps", place: "29.7869, 34.9884", answer: "העץ הבודד", code: "שיטה48" };
    const secrets = secretsOf(st);
    expect(secrets).toContain("שיטה48");
    expect(secrets).not.toContain("העצהבודד");
    expect(await answerCheck("העץ  הבודד!", "g/0")).toBe(await answerCheck("העץ הבודד", "g/0"));
    expect(await answerCheck("העץ הבודד", "g/0")).not.toBe(await answerCheck("העץ הבודד", "g/1"));
    // Several answers, separated by "|".
    expect(secretsOf({ type: "codes", answer: "tree | the lone tree" })).toEqual(["tree", "thelonetree"]);
    // Without a backup code the answer still opens, as before.
    expect(secretsOf({ ...st, code: "" })).toContain("העצהבודד");
    const ev = { name: "x", stations: [st, { type: "codes", title: "Next", answer: "a" }] };
    const built = await buildPlay(ev);
    const first = await openBox(built.boxes[0], "", saltFor(built.id, 0));
    expect(first.ah).toContain(await answerCheck("העץ הבודד", saltFor(built.id, 0)));
    expect(await openBox(first.a, "העצהבודד", saltFor(built.id, 1))).toBeNull();
    expect(await openBox(first.a, "שיטה48", saltFor(built.id, 1))).toBeTruthy();
  }, 30000);
});

describe("hints by time in the game", () => {
  it("carries the event's rule in the meta, and nothing when hints are free", async () => {
    const event = { name: "x", stations: [{ id: "a", type: "riddle-cards", answer: "dog" }], play: { hintMode: "auto", hintMinutes: 7 } };
    expect((await buildPlay(event)).meta.ha).toEqual({ m: 7, a: 1 });
    event.play.hintMode = "ask";
    expect((await buildPlay(event)).meta.ha).toBeUndefined();
  });
});

describe("a lock used again", () => {
  it("names the station whose lock it is, with that lock's size", async () => {
    const ev = event();
    ev.stations[0] = { ...ev.stations[0], id: "a", lockType: "digits", lockDigits: "4" };
    ev.stations[1] = { ...ev.stations[1], id: "b", lockType: "digits", lockDigits: "", lockFrom: "a" };
    const built = await buildPlay(ev);
    expect(built.boxes.length).toBe(ev.stations.length);
    const first = await openBox(built.boxes[0], "", saltFor("game1", 0));
    expect(first.lk.re).toBeUndefined();
    const second = await openBox(built.boxes[1], "undertheacacia", saltFor("game1", 1));
    expect(second.lk).toMatchObject({ t: "digits", n: 4, re: { n: 1, ti: ev.stations[0].title } });
  }, 30000);

  it("ignores a lock of another kind or from a later station", async () => {
    const ev = event();
    ev.stations[0] = { ...ev.stations[0], id: "a", lockType: "letters", lockDigits: "4" };
    ev.stations[1] = { ...ev.stations[1], id: "b", lockType: "digits", lockDigits: "3", lockFrom: "a" };
    const second = await openBox((await buildPlay(ev)).boxes[1], "undertheacacia", saltFor("game1", 1));
    expect(second.lk.re).toBeUndefined();
  }, 30000);

  it("turns a cipher wheel station into rings to turn on the phone", () => {
    const st = { type: "wheel" };
    expect(wheelOf(st, () => ({ message: "ABC", shift: 3 }))).toBeNull(); // the printed wheel
    const cw = wheelOf(st, () => ({ message: "ABC", shift: 3, phone: true }));
    expect(cw).toEqual({ a: "ABCDEFGHIJKLMNOPQRSTUVWXYZ", c: "DEF", r: 0, p: ["A", "D"] });
    expect(wheelOf(st, () => ({ message: "שלום", shift: 1, clue: "number", clueText: "  בהצלחה ", phone: true }))).toMatchObject({ r: 1, n: 1, x: "בהצלחה" });
    expect(wheelOf(st, () => ({ message: "ABC", shift: 3, clue: "none", phone: true }))).not.toHaveProperty("p");
    expect(wheelOf(st, () => ({ message: "", phone: true }))).toBeNull();
    expect(wheelOf({ type: "codes" }, () => ({ message: "ABC", phone: true }))).toBeNull();
  });
});

describe("a phone card's drawings", () => {
  it("are taken from the station's copied pages, or the pages are shown", async () => {
    const { withFigures } = await import("./gamelink.js");
    const card = { d: "rtl", b: [{ h: "Chess" }, { fig: "board", alt: "The board" }, { fill: "Code", f: [3] }] };
    const sheets = [{ html: "<section></section>", w: 600, h: 800, figs: { board: { html: "<svg></svg>", w: 400, h: 400 } } }];
    expect(withFigures(card, sheets).b[1]).toEqual({ fig: { html: "<svg></svg>", w: 400, h: 400 }, alt: "The board" });
    expect(withFigures(card, [{ html: "", w: 1, h: 1 }])).toBeNull();
    expect(withFigures(card, undefined)).toBeNull();
    const plain = { d: "rtl", b: [{ p: "x" }] };
    expect(withFigures(plain, undefined)).toBe(plain);
    expect(withFigures(null, sheets)).toBeNull();
  });
});
