import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REPO, checkToken, gameUrls, groupVersions, listCommits, publishFiles, restoreVersion, savedToken, saveToken, slugOf, tokenRemembered, unpublish } from "./github.js";

// A pretend GitHub: files by path, a commit for every change (with the files
// as they were then), and a log of the calls.
function fakeGitHub({ push = true } = {}) {
  const files = new Map();
  const commits = [];
  const log = [];
  const headers = [];
  let n = 0;
  const b64 = (t) => Buffer.from(t, "utf8").toString("base64");
  const commit = (message) =>
    commits.unshift({ sha: `c${commits.length + 1}`.padEnd(40, "0"), commit: { message, committer: { date: new Date().toISOString() } }, files: new Map(files) });
  const fetchFn = async (url, opts) => {
    const u = new URL(url);
    const path = decodeURI(u.pathname);
    log.push(`${opts.method} ${path}`);
    headers.push(opts.headers);
    const json = (status, body) => ({ status, ok: status < 300, json: async () => body, text: async () => body });
    if (path === `/repos/${REPO}`) return json(200, { permissions: { push } });
    if (path === `/repos/${REPO}/commits`) {
      const folder = `${u.searchParams.get("path")}/`;
      return json(200, commits.filter((c, i) => [...c.files.keys(), ...(commits[i + 1]?.files.keys() || [])].some((k) => k.startsWith(folder))));
    }
    const file = path.replace(`/repos/${REPO}/contents/`, "");
    const ref = u.searchParams.get("ref");
    if (opts.method === "GET" && ref) {
      const old = commits.find((c) => c.sha === ref)?.files.get(file);
      return old ? json(200, old.text) : json(404, {});
    }
    if (opts.method === "GET") return files.has(file) ? json(200, { sha: files.get(file).sha, content: b64(files.get(file).text) }) : json(404, {});
    if (opts.method === "PUT") {
      const body = JSON.parse(opts.body);
      if (files.has(file) && body.sha !== files.get(file).sha) return json(409, {});
      files.set(file, { sha: `s${++n}`, text: Buffer.from(body.content, "base64").toString("utf8") });
      commit(body.message);
      return json(201, {});
    }
    if (opts.method === "DELETE") {
      files.delete(file);
      commit(JSON.parse(opts.body).message);
      return json(200, {});
    }
  };
  return { files, commits, log, headers, fetchFn };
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

  it("writes a picture given as base64, once", async () => {
    const pic = Buffer.from("JPEGBYTES").toString("base64");
    const files = [{ name: "share.jpg", b64: pic }];
    expect(await publishFiles("t", "ramon", files, { title: "Ramon" }, { fetchFn: gh.fetchFn })).toEqual(["share.jpg", "games.json"]);
    expect(gh.files.get("ramon/share.jpg").text).toBe("JPEGBYTES");
    expect(await publishFiles("t", "ramon", files, { title: "Ramon" }, { fetchFn: gh.fetchFn })).toEqual([]);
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

  it("puts an earlier version back, and takes down files it didn't have", async () => {
    const v1 = [{ name: "game.json", text: "{\"v\":1}" }, { name: "index.html", text: "<p>one</p>" }];
    await publishFiles("t", "ramon", v1, { title: "R" }, { fetchFn: gh.fetchFn });
    vi.setSystemTime(Date.now() + 60 * 60 * 1000);
    const v2 = [{ name: "game.json", text: "{\"v\":2}" }, { name: "index.html", text: "<p>two</p>" }, { name: "organisers.html", text: "sealed" }];
    await publishFiles("t", "ramon", v2, { title: "R" }, { fetchFn: gh.fetchFn });

    let versions = groupVersions(await listCommits("ramon", { fetchFn: gh.fetchFn }), "ramon");
    expect(versions.map((v) => [v.kind, v.files])).toEqual([
      ["publish", ["organisers.html", "index.html", "game.json"]],
      ["publish", ["index.html", "game.json"]],
    ]);
    expect(gh.headers.at(-1).Authorization).toBeUndefined(); // reading needs no token

    vi.setSystemTime(Date.now() + 60 * 60 * 1000);
    const changed = await restoreVersion("t", "ramon", versions[1].sha, { title: "R" }, { fetchFn: gh.fetchFn });
    expect(changed).toEqual(["game.json", "index.html", "organisers.html", "games.json"]);
    expect(gh.files.get("ramon/index.html").text).toBe("<p>one</p>");
    expect(gh.files.has("ramon/organisers.html")).toBe(false);

    versions = groupVersions(await listCommits("ramon", { fetchFn: gh.fetchFn }), "ramon");
    expect(versions[0]).toMatchObject({ kind: "restore", from: versions[2].sha.slice(0, 7), files: ["index.html", "game.json"] });
    expect(versions).toHaveLength(3);
  });

  it("won't put back a version that has no game", async () => {
    await publishFiles("t", "ramon", [{ name: "game.json", text: "{}" }], { title: "R" }, { fetchFn: gh.fetchFn });
    await unpublish("t", "ramon", ["game.json"], { fetchFn: gh.fetchFn });
    const [removed] = groupVersions(await listCommits("ramon", { fetchFn: gh.fetchFn }), "ramon");
    expect(removed.kind).toBe("remove");
    await expect(restoreVersion("t", "ramon", removed.sha, { title: "R" }, { fetchFn: gh.fetchFn })).rejects.toMatchObject({ code: "no-version" });
  });

  it("groups commits into versions by kind and time", () => {
    const c = (sha, message, min) => ({ sha, commit: { message, committer: { date: new Date(Date.UTC(2026, 0, 1, 10, min)).toISOString() } } });
    const versions = groupVersions(
      [
        c("e", "Remove g/game.json", 90),
        c("d", "Publish g: index.html", 31),
        c("c", "Remove g/organisers.html", 30), // a publish without a passphrase takes this one down
        c("b", "Publish g: game.json", 30),
        c("x", "Publish other: game.json", 20),
        c("a", "Publish g: game.json", 0),
      ],
      "g",
    );
    expect(versions.map((v) => [v.sha, v.kind, v.files.join()])).toEqual([
      ["e", "remove", "game.json"],
      ["d", "publish", "index.html,game.json"],
      ["a", "publish", "game.json"],
    ]);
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
