import { beforeAll, describe, expect, it } from "vitest";

// A stand-in for the browser's localStorage.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

let ev;
beforeAll(async () => {
  ev = await import("./events.js");
});

describe("events", () => {
  it("adds stations that start from the tool's own settings and picture", () => {
    store.set("outdoorescape.jigsaw.v1", '{"message":"hi"}');
    store.set("outdoorescape.jigsaw.image", "data:image/png;base64,AAA");
    const event = ev.createEvent("  Desert day ");
    expect(event.name).toBe("Desert day");
    const st = ev.addStation(event, "jigsaw");
    const key = ev.stationKey(event.id, st.id);
    expect(store.get(key)).toBe('{"message":"hi"}');
    expect(store.get(`${key}.image`)).toBe("data:image/png;base64,AAA");
    expect(ev.challengeOf(st).id).toBe("jigsaw");
  });

  it("reorders and removes stations, forgetting their settings", () => {
    const event = ev.createEvent("Two");
    const a = ev.addStation(event, "codes");
    const b = ev.addStation(event, "map");
    ev.moveStation(event, 1, -1);
    expect(event.stations.map((s) => s.id)).toEqual([b.id, a.id]);
    store.set(ev.stationKey(event.id, a.id), "{}");
    ev.removeStation(event, a.id);
    expect(event.stations).toHaveLength(1);
    expect(store.has(ev.stationKey(event.id, a.id))).toBe(false);
  });

  it("deletes an event with its stations' settings", () => {
    const event = ev.createEvent("Gone");
    const st = ev.addStation(event, "codes");
    store.set(ev.stationKey(event.id, st.id), "{}");
    ev.deleteEvent(event.id);
    expect(ev.findEvent(event.id)).toBe(null);
    expect(store.has(ev.stationKey(event.id, st.id))).toBe(false);
  });
});

describe("sharing events", () => {
  it("exports an event with its stations' settings and pictures, and imports it back", () => {
    const event = ev.createEvent("Shared");
    const st = ev.addStation(event, "jigsaw");
    st.location = "Big rock";
    const key = ev.stationKey(event.id, st.id);
    store.set(key, '{"message":"meet at noon"}');
    store.set(`${key}.image`, "data:image/png;base64,BBB");

    const file = JSON.parse(JSON.stringify(ev.exportEvents([event.id])));
    expect(file.format).toBe(ev.FILE_FORMAT);
    expect(file.events).toHaveLength(1);
    expect(file.events[0].stations[0]).toMatchObject({ location: "Big rock", settings: { message: "meet at noon" }, image: "data:image/png;base64,BBB" });

    const list = ev.readEventsFile(file);
    expect(ev.clashes(list)).toEqual([event.id]);

    // Kept beside the original: new ids, own copies of the settings.
    const before = ev.events.length;
    expect(ev.importEvents(list)).toMatchObject({ added: 1, replaced: 0 });
    expect(ev.events).toHaveLength(before + 1);
    const copy = ev.events.at(-1);
    expect(copy.id).not.toBe(event.id);
    expect(copy.name).toBe("Shared");
    const copyKey = ev.stationKey(copy.id, copy.stations[0].id);
    expect(JSON.parse(store.get(copyKey))).toEqual({ message: "meet at noon" });
    expect(store.get(`${copyKey}.image`)).toBe("data:image/png;base64,BBB");

    // Replacing: same id, the file's version wins.
    list[0].name = "Shared v2";
    list[0].stations[0].settings = { message: "changed" };
    expect(ev.importEvents(list, { replace: true })).toMatchObject({ added: 0, replaced: 1 });
    const again = ev.findEvent(event.id);
    expect(again.name).toBe("Shared v2");
    expect(JSON.parse(store.get(ev.stationKey(event.id, st.id)))).toEqual({ message: "changed" });
    expect(ev.events.filter((e) => e.id === event.id)).toHaveLength(1);
  });

  it("keeps each key lock pointing at its holder when stations get new ids", () => {
    const event = ev.createEvent("Keys");
    const holder = ev.addStation(event, "codes");
    const locked = ev.addStation(event, "codes");
    locked.lockType = "key";
    locked.keyAt = holder.id;

    const copy = ev.duplicateEvent(event.id, "Keys 2");
    expect(copy.stations[1].keyAt).toBe(copy.stations[0].id);
    expect(copy.stations[0].id).not.toBe(holder.id);

    const list = ev.readEventsFile(JSON.parse(JSON.stringify(ev.exportEvents([event.id]))));
    ev.importEvents(list);
    const imported = ev.events.at(-1);
    expect(imported.id).not.toBe(event.id);
    expect(imported.stations[1].keyAt).toBe(imported.stations[0].id);
  });

  it("refuses files that aren't events", () => {
    expect(() => ev.readEventsFile({ hello: 1 })).toThrow();
    expect(() => ev.readEventsFile({ format: ev.FILE_FORMAT, events: [{ id: 1 }] })).toThrow();
    expect(ev.exportFileName({ name: 'Desert: day/1' })).toBe("Desert- day-1.escape.json");
  });

  it("makes the city walk with the phone: each station opens on arrival, two posters read through the camera", async () => {
    const { cameraOf } = await import("../play/gamelink.js");
    const { planCamGrille, lettersOf } = await import("../tools/camgrille/camgrille.js");
    const { planClocks } = await import("../tools/clocks/clocks.js");
    for (const lang of ["he", "en", "es"]) {
      const event = ev.createFromTemplate("phonecity", lang);
      const settingsOf = (st) => JSON.parse(store.get(ev.stationKey(event.id, st.id)));
      expect(event.stations.every((st) => st.arrive && !st.lockType)).toBe(true);
      expect(event.stations.map((st) => cameraOf(st, settingsOf)?.k || "")).toEqual(["", "g", "", "r"]);
      const [, grille, clocks, red] = event.stations;
      const plan = planCamGrille(settingsOf(grille));
      expect(plan.problems).toEqual([]);
      expect(grille.answer.split("|").map((a) => lettersOf(a).join(""))).toContain(plan.letters.join(""));
      expect(planClocks(settingsOf(clocks)).problems.filter((p) => p.level === "error")).toEqual([]);
      expect(clocks.answer).toBe(settingsOf(clocks).code);
      expect(red.answer.split("|").map((a) => a.trim().toLowerCase())).toContain(settingsOf(red).message.toLowerCase());
    }
  });

  it("makes each ready game in every language, with codes that match their answers", async () => {
    const { convert } = await import("../tools/lockcode/lockcode.js");
    const { checkCode } = await import("../locks/locks.js");
    for (const id of ev.TEMPLATES)
      for (const lang of ["he", "en", "es"]) {
        const event = ev.createFromTemplate(id, lang);
        expect(event.name).toBeTruthy();
        expect(event.stations.length).toBeGreaterThan(2);
        for (const st of event.stations) {
          expect(ev.challengeOf(st), `${id} ${st.type}`).toBeTruthy();
          // A station opened with a key needs no answer, but its key must be somewhere.
          if (st.lockType === "key") expect(event.stations.some((x) => x.id === st.keyAt), `${id} key`).toBe(true);
          else expect(st.answer).toBeTruthy();
          const settings = JSON.parse(store.get(ev.stationKey(event.id, st.id)));
          if (st.type === "guidebook") {
            const { checkGuide } = await import("../tools/guidebook/guidebook.js");
            expect(checkGuide(settings).problems, `${id} ${lang} guidebook`).toEqual([]);
          }
          if (st.type === "lock-code") expect(convert(settings.answer, { method: "keypad", digits: +settings.digits }).code).toBe(st.code);
          if (st.type === "matchstick") {
            const { planMatchsticks } = await import("../tools/matchstick/matchstick.js");
            const plan = planMatchsticks({ seed: 1, ops: "both", ...settings });
            expect(plan.problems.filter((p) => p.level === "error")).toEqual([]);
          }
          if (st.type === "word-search") {
            // Its words in the game's language: never the studio's defaults.
            expect(settings.words, `${id} ${lang} words`).toBeTruthy();
            const hebrew = /[\u0590-\u05FF]/;
            expect(hebrew.test(settings.words), `${id} ${lang} words' script`).toBe(hebrew.test(settings.message));
            const { planWordSearch } = await import("../tools/wordsearch/wordsearch.js");
            expect(planWordSearch(settings).problems.filter((p) => p.level === "error")).toEqual([]);
          }
          if (st.code) expect(checkCode(st.code, st.lockType, st.lockDigits), `${id} ${st.code}`).toEqual([]);
        }
        if (id !== "example") {
          expect(event.play.intro).toBeTruthy();
          expect(event.page.lang).toBe(lang);
        }
      }
  });
});

describe("ready games in Spanish", () => {
  it("are Spanish throughout: their own words, never Hebrew or the English text", async () => {
    const hebrew = /[\u0590-\u05FF]/;
    const { planSymbols } = await import("../tools/symbols/symbols.js");
    const { planLetterMaze } = await import("../tools/lettermaze/maze.js");
    const { checkAcrostic } = await import("../tools/acrostic/acrostic.js");
    for (const id of ev.TEMPLATES) {
      const en = ev.createFromTemplate(id, "en");
      const es = ev.createFromTemplate(id, "es");
      const settingsOf = (event, st) => JSON.parse(store.get(ev.stationKey(event.id, st.id)));
      const all = JSON.stringify({ ...es, settings: es.stations.map((st) => settingsOf(es, st)) });
      expect(hebrew.test(all), `${id} has Hebrew`).toBe(false);
      expect(es.name).not.toBe(en.name);
      if (es.play) expect(es.play.intro).not.toBe(en.play.intro);
      if (es.page) expect(es.page.title).not.toBe(en.page.title);
      es.stations.forEach((st, i) => {
        expect(st.title, `${id} ${st.type} title`).not.toBe(en.stations[i].title);
        if (st.hints) expect(st.hints).not.toBe(en.stations[i].hints);
        const s = settingsOf(es, st);
        if (s.message && !/^\d+$/.test(s.message)) expect(s.message, `${id} ${st.type} message`).not.toBe(settingsOf(en, en.stations[i]).message);
        if (st.type === "symbols") expect(planSymbols(s).problems, `${id} symbols`).toEqual([]);
        if (st.type === "letter-maze") expect(planLetterMaze(s).problems.filter((p) => p.level === "error"), `${id} maze`).toEqual([]);
        if (st.type === "acrostic") expect(checkAcrostic(s).problems, `${id} acrostic`).toEqual([]);
      });
    }
  });
});

describe("published games against the site", () => {
  const build = { time: "2026-12-01T10:00:00Z" };
  const at = Date.parse("2026-12-10T10:00:00Z");
  it("tells an edit after publishing from a studio update", () => {
    expect(ev.publishState({ updated: at }, build)).toBe("none");
    expect(ev.publishState({ publish: { slug: "g", at }, updated: at + 500 }, build)).toBe("current");
    expect(ev.publishState({ publish: { slug: "g", at }, updated: at + 60000 }, build)).toBe("changed");
    expect(ev.publishState({ publish: { slug: "g", at }, updated: at }, { time: "2026-12-11T00:00:00Z" })).toBe("studio");
    expect(ev.publishState({ publish: { slug: "g", at }, updated: at }, { time: "" })).toBe("current");
    expect(ev.publishState({ publish: { slug: "g", at, restored: { sha: "abc", at: 1 } }, updated: at + 60000 }, build)).toBe("restored");
  });
});
