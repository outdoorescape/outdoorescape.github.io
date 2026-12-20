// Publishing games to their own site on GitHub
// (github.com/outdoorescape-games/outdoorescape-games.github.io, served at
// outdoorescape-games.github.io). It is a separate origin from the studio, so
// a published page can never read what the studio keeps in the browser.
//
// Each game is a folder: game.json (the locked phone game), index.html (the
// public page) and organisers.html (sealed with the organisers' passphrase).
// games.json lists every published game.
//
// Writing needs a GitHub token. Use a fine-grained token limited to the
// games repository with "Contents: read and write" and nothing else, so
// even a leaked token can't touch the main site. It is kept only in this
// browser, and by default only until the tab is closed.

export const OWNER = "outdoorescape-games";
export const REPO = `${OWNER}/${OWNER}.github.io`;
export const MAIN = "https://outdoorescape.github.io/";
export const SITE = `https://${OWNER}.github.io/`;
/** Published pages always point at the live studio, wherever they were published from. */
export const PLAY = `${MAIN}play.html`;
const API = "https://api.github.com";
const TOKEN_KEY = "outdoorescape.publish.token";

// Kept for this tab only (sessionStorage) unless asked to remember it on this
// computer (localStorage). Forgetting clears both.
export const savedToken = () => sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || "";
export const tokenRemembered = () => !!localStorage.getItem(TOKEN_KEY);
export function saveToken(t, { remember = false } = {}) {
  sessionStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
  if (t) (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, t.trim());
}

/** A game's folder name: Latin letters, digits and dashes. */
export function slugOf(event) {
  const raw = String(event.page?.fileName || event.name || "").toLowerCase().replace(/\.html$/, "");
  const slug = raw.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return slug || `game-${event.play?.id || "x"}`;
}

const utf8ToB64 = (text) => {
  const bytes = new TextEncoder().encode(text);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const b64ToUtf8 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

export class PublishError extends Error {
  constructor(code, status) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

function client(token, fetchFn = globalThis.fetch.bind(globalThis)) {
  const call = async (method, path, body) => {
    const res = await fetchFn(`${API}${path}`, {
      method,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 404 && method === "GET") return null;
    if (res.status === 401) throw new PublishError("bad-token", 401);
    if (res.status === 403 || (res.status === 404 && method !== "GET")) throw new PublishError("no-access", res.status);
    if (!res.ok) throw new PublishError("failed", res.status);
    return res.json();
  };
  return {
    call,
    async read(path) {
      const file = await call("GET", `/repos/${REPO}/contents/${encodeURI(path)}`);
      return file && { sha: file.sha, text: b64ToUtf8(file.content || "") };
    },
    async remove(path) {
      const old = await call("GET", `/repos/${REPO}/contents/${encodeURI(path)}`);
      if (!old) return false;
      await call("DELETE", `/repos/${REPO}/contents/${encodeURI(path)}`, { message: `Remove ${path}`, sha: old.sha });
      return true;
    },
    async write(path, text, message) {
      const old = await call("GET", `/repos/${REPO}/contents/${encodeURI(path)}`);
      if (old && b64ToUtf8(old.content || "") === text) return false; // unchanged
      await call("PUT", `/repos/${REPO}/contents/${encodeURI(path)}`, { message, content: utf8ToB64(text), ...(old ? { sha: old.sha } : {}) });
      return true;
    },
  };
}

/** Can this token write to the games repository? */
export async function checkToken(token, fetchFn) {
  const repo = await client(token, fetchFn).call("GET", `/repos/${REPO}`);
  if (!repo) throw new PublishError("no-access", 404);
  if (!repo.permissions?.push) throw new PublishError("read-only", 200);
  return true;
}

/**
 * Write a game's files. files: [{ name, text }] inside the game's folder.
 * Also updates games.json. Returns the names that changed.
 */
export async function publishFiles(token, slug, files, entry, { fetchFn, remove = [] } = {}) {
  const gh = client(token, fetchFn);
  const changed = [];
  for (const f of files) {
    if (await gh.write(`${slug}/${f.name}`, f.text, `Publish ${slug}: ${f.name}`)) changed.push(f.name);
  }
  for (const name of remove) if (await gh.remove(`${slug}/${name}`)) changed.push(name);
  const list = await gh.read("games.json");
  let games = [];
  try {
    games = JSON.parse(list?.text || "[]");
  } catch {
    games = [];
  }
  // The date moves only when the game itself changed.
  const before = games.find((g) => g.slug === slug);
  const updated = changed.length || !before?.updated ? new Date().toISOString() : before.updated;
  const created = before?.created || before?.updated || updated;
  games = [{ slug, ...entry, created, updated }, ...games.filter((g) => g.slug !== slug)];
  if (await gh.write("games.json", JSON.stringify(games, null, 1) + "\n", `List ${slug}`)) changed.push("games.json");
  return changed;
}

/** Take a game off the site: delete its files and its line in games.json. */
export async function unpublish(token, slug, names, { fetchFn } = {}) {
  const gh = client(token, fetchFn);
  for (const name of names) await gh.remove(`${slug}/${name}`);
  const list = await gh.read("games.json");
  if (list) {
    const games = JSON.parse(list.text || "[]").filter((g) => g.slug !== slug);
    await gh.write("games.json", JSON.stringify(games, null, 1) + "\n", `Unlist ${slug}`);
  }
}

/** The addresses of a published game. */
export const gameUrls = (slug, playBase) => ({
  page: `${SITE}${slug}/`,
  organisers: `${SITE}${slug}/organisers.html`,
  data: `${SITE}${slug}/game.json`,
  play: `${playBase}?g=${encodeURIComponent(slug)}`,
  station: (i) => `${playBase}?g=${encodeURIComponent(slug)}&s=${i + 1}`,
});
