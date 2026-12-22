import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeGithub } from "../../../server/test/fakes.js";
import { checkToken, gameUrls, groupVersions, listCommits, publishFiles, restoreVersion, savedToken, saveToken, slugOf, tokenRemembered, unpublish } from "./github.js";

// A pretend GitHub (shared with the server's tests): files by path, the Git
// data API for writing, and every commit with the files as they were then.
const fakeGitHub = (opts = {}) => {
  const gh = fakeGithub({ token: "t", ...opts });
  gh.fetchFn = gh.fetch;
  return gh;
};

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
    expect(gh.text("ramon/share.jpg")).toBe("JPEGBYTES");
    expect(await publishFiles("t", "ramon", files, { title: "Ramon" }, { fetchFn: gh.fetchFn })).toEqual([]);
  });

  it("writes a game's files and lists it, and skips what hasn't changed", async () => {
    const files = [{ name: "game.json", text: "{\"a\":1}" }, { name: "index.html", text: "<p>שלום</p>" }];
    const changed = await publishFiles("t", "ramon", files, { title: "Ramon" }, { fetchFn: gh.fetchFn });
    expect(changed).toEqual(["game.json", "index.html", "games.json"]);
    expect(gh.text("ramon/index.html")).toBe("<p>שלום</p>");
    const listed = JSON.parse(gh.text("games.json"));
    expect(listed).toMatchObject([{ slug: "ramon", title: "Ramon" }]);
    expect(listed[0].updated).toMatch(/^\d{4}-/);
    expect(listed[0].created).toBe(listed[0].updated);

    expect(await publishFiles("t", "ramon", files, { title: "Ramon" }, { fetchFn: gh.fetchFn })).toEqual([]);
    files[1].text = "<p>שלום עולם</p>";
    later();
    expect(await publishFiles("t", "ramon", files, { title: "Ramon" }, { fetchFn: gh.fetchFn })).toEqual(["index.html", "games.json"]);

    const ramon = JSON.parse(gh.text("games.json"))[0];
    expect(ramon.created < ramon.updated).toBe(true);
    await publishFiles("t", "timna", files, { title: "Timna" }, { fetchFn: gh.fetchFn });
    expect(JSON.parse(gh.text("games.json")).map((g) => g.slug)).toEqual(["timna", "ramon"]);
  });

  it("writes a whole publish in one commit, so the site rebuilds once", async () => {
    const files = [{ name: "game.json", text: "{}" }, { name: "index.html", text: "<p>hi</p>" }, { name: "share.jpg", b64: Buffer.from("JPEG").toString("base64") }];
    await publishFiles("t", "ramon", files, { title: "R" }, { fetchFn: gh.fetchFn });
    expect(gh.commits).toHaveLength(1);
    expect([...gh.files.keys()].sort()).toEqual(["games.json", "ramon/game.json", "ramon/index.html", "ramon/share.jpg"]);
    await publishFiles("t", "ramon", files.slice(0, 1), { title: "R" }, { fetchFn: gh.fetchFn, remove: ["index.html", "share.jpg"] });
    expect(gh.commits).toHaveLength(2);
    await unpublish("t", "ramon", ["game.json", "index.html"], { fetchFn: gh.fetchFn });
    expect(gh.commits).toHaveLength(3);
    expect([...gh.files.keys()]).toEqual(["games.json"]);
  });

  it("reads again and retries when someone else published meanwhile", async () => {
    const real = gh.fetchFn;
    let raced = false;
    const racing = async (url, opts) => {
      // Just before our commit lands, another publish gets in first.
      if (!raced && opts.method === "PATCH") {
        raced = true;
        gh.seed("other/game.json", "{}");
      }
      return real(url, opts);
    };
    expect(await publishFiles("t", "ramon", [{ name: "game.json", text: "{}" }], { title: "R" }, { fetchFn: racing })).toEqual(["game.json", "games.json"]);
    expect(gh.text("other/game.json")).toBe("{}");
    expect(gh.text("ramon/game.json")).toBe("{}");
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
    expect(JSON.parse(gh.text("games.json"))).toEqual([]);
  });

  it("puts an earlier version back, and takes down files it didn't have", async () => {
    const v1 = [{ name: "game.json", text: "{\"v\":1}" }, { name: "index.html", text: "<p>one</p>" }];
    await publishFiles("t", "ramon", v1, { title: "R" }, { fetchFn: gh.fetchFn });
    vi.setSystemTime(Date.now() + 60 * 60 * 1000);
    const v2 = [{ name: "game.json", text: "{\"v\":2}" }, { name: "index.html", text: "<p>two</p>" }, { name: "organisers.html", text: "sealed" }];
    await publishFiles("t", "ramon", v2, { title: "R" }, { fetchFn: gh.fetchFn });

    let versions = groupVersions(await listCommits("ramon", { fetchFn: gh.fetchFn }), "ramon");
    expect(versions.map((v) => [v.kind, v.files])).toEqual([
      ["publish", ["game.json", "index.html", "organisers.html"]],
      ["publish", ["game.json", "index.html"]],
    ]);
    expect(gh.calls.at(-1).auth).toBeUndefined(); // reading needs no token

    vi.setSystemTime(Date.now() + 60 * 60 * 1000);
    const changed = await restoreVersion("t", "ramon", versions[1].sha, { title: "R" }, { fetchFn: gh.fetchFn });
    expect(changed).toEqual(["game.json", "index.html", "organisers.html", "games.json"]);
    expect(gh.text("ramon/index.html")).toBe("<p>one</p>");
    expect(gh.files.has("ramon/organisers.html")).toBe(false);

    versions = groupVersions(await listCommits("ramon", { fetchFn: gh.fetchFn }), "ramon");
    expect(versions[0]).toMatchObject({ kind: "restore", from: versions[2].sha.slice(0, 7), files: ["game.json", "index.html"] });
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
        c("f", "Publish g: game.json, index.html; remove organisers.html", 200),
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
      ["f", "publish", "game.json,index.html"],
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
