import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REPO, checkToken, gameUrls, publishFiles, savedToken, saveToken, slugOf, tokenRemembered, unpublish } from "./github.js";

// A pretend GitHub: files by path, and a log of the calls.
function fakeGitHub({ push = true } = {}) {
  const files = new Map();
  const log = [];
  let n = 0;
  const b64 = (t) => Buffer.from(t, "utf8").toString("base64");
  const fetchFn = async (url, opts) => {
    const path = decodeURI(new URL(url).pathname);
    log.push(`${opts.method} ${path}`);
    const json = (status, body) => ({ status, ok: status < 300, json: async () => body });
    if (path === `/repos/${REPO}`) return json(200, { permissions: { push } });
    const file = path.replace(`/repos/${REPO}/contents/`, "");
    if (opts.method === "GET") return files.has(file) ? json(200, { sha: files.get(file).sha, content: b64(files.get(file).text) }) : json(404, {});
    if (opts.method === "PUT") {
      const body = JSON.parse(opts.body);
      if (files.has(file) && body.sha !== files.get(file).sha) return json(409, {});
      files.set(file, { sha: `s${++n}`, text: Buffer.from(body.content, "base64").toString("utf8") });
      return json(201, {});
    }
    if (opts.method === "DELETE") {
      files.delete(file);
      return json(200, {});
    }
  };
  return { files, log, fetchFn };
}

describe("publishing to the games repository", () => {
  let gh;
  // A clock that moves a second between publishes, however fast they run.
  const later = () => vi.setSystemTime(Date.now() + 1000);
  beforeEach(() => {
    gh = fakeGitHub();
    vi.useFakeTimers({ toFake: ["Date"] });
  });
  afterEach(() => vi.useRealTimers());

  it("names game folders safely", () => {
    expect(slugOf({ name: "Ramon Crater!", page: {} })).toBe("ramon-crater");
    expect(slugOf({ name: "x", page: { fileName: "Timna 2.html" } })).toBe("timna-2");
    expect(slugOf({ name: "מכתש רמון", play: { id: "ab12" } })).toBe("game-ab12");
  });

  it("checks that a token may write", async () => {
    await expect(checkToken("t", gh.fetchFn)).resolves.toBe(true);
    await expect(checkToken("t", fakeGitHub({ push: false }).fetchFn)).rejects.toMatchObject({ code: "read-only" });
  });

  it("writes a game's files and lists it, and skips what hasn't changed", async () => {
    const files = [{ name: "game.json", text: "{\"a\":1}" }, { name: "index.html", text: "<p>שלום</p>" }];
    const changed = await publishFiles("t", "ramon", files, { title: "Ramon" }, { fetchFn: gh.fetchFn });
    expect(changed).toEqual(["game.json", "index.html", "games.json"]);
    expect(gh.files.get("ramon/index.html").text).toBe("<p>שלום</p>");
    const listed = JSON.parse(gh.files.get("games.json").text);
    expect(listed).toMatchObject([{ slug: "ramon", title: "Ramon" }]);
    expect(listed[0].updated).toMatch(/^\d{4}-/);
    expect(listed[0].created).toBe(listed[0].updated);

    expect(await publishFiles("t", "ramon", files, { title: "Ramon" }, { fetchFn: gh.fetchFn })).toEqual([]);
    files[1].text = "<p>שלום עולם</p>";
    later();
    expect(await publishFiles("t", "ramon", files, { title: "Ramon" }, { fetchFn: gh.fetchFn })).toEqual(["index.html", "games.json"]);

    const ramon = JSON.parse(gh.files.get("games.json").text)[0];
    expect(ramon.created < ramon.updated).toBe(true);
    await publishFiles("t", "timna", files, { title: "Timna" }, { fetchFn: gh.fetchFn });
    expect(JSON.parse(gh.files.get("games.json").text).map((g) => g.slug)).toEqual(["timna", "ramon"]);
  });

  it("removes files a game no longer has", async () => {
    const files = [{ name: "game.json", text: "{}" }, { name: "organisers.html", text: "x" }];
    await publishFiles("t", "ramon", files, { title: "R" }, { fetchFn: gh.fetchFn });
    later();
    const changed = await publishFiles("t", "ramon", files.slice(0, 1), { title: "R" }, { fetchFn: gh.fetchFn, remove: ["organisers.html"] });
    expect(changed).toEqual(["organisers.html", "games.json"]);
    expect(gh.files.has("ramon/organisers.html")).toBe(false);
  });

  it("takes a game off the site", async () => {
    await publishFiles("t", "ramon", [{ name: "game.json", text: "{}" }], { title: "R" }, { fetchFn: gh.fetchFn });
    await unpublish("t", "ramon", ["game.json", "index.html"], { fetchFn: gh.fetchFn });
    expect(gh.files.has("ramon/game.json")).toBe(false);
    expect(JSON.parse(gh.files.get("games.json").text)).toEqual([]);
  });

  it("gives short addresses", () => {
    const u = gameUrls("ramon", "https://outdoorescape.github.io/play.html");
    expect(u.play).toBe("https://outdoorescape.github.io/play.html?g=ramon");
    expect(u.station(1)).toBe("https://outdoorescape.github.io/play.html?g=ramon&s=2");
    expect(u.page).toBe("https://outdoorescape-games.github.io/ramon/");
  });
});

describe("keeping the token", () => {
  const store = () => {
    const m = new Map();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
  };
  let local, session;
  beforeEach(() => {
    vi.stubGlobal("localStorage", (local = store()));
    vi.stubGlobal("sessionStorage", (session = store()));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("keeps it for the tab only, unless asked to remember", () => {
    saveToken(" tok ");
    expect(savedToken()).toBe("tok");
    expect(local.m.size).toBe(0);
    expect(tokenRemembered()).toBe(false);

    saveToken("tok2", { remember: true });
    expect(savedToken()).toBe("tok2");
    expect(session.m.size).toBe(0);
    expect(tokenRemembered()).toBe(true);
  });

  it("forgets it everywhere", () => {
    saveToken("tok", { remember: true });
    saveToken("");
    expect(savedToken()).toBe("");
    expect(local.m.size + session.m.size).toBe(0);
  });
});
