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
const BRANCH = "main";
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

const b64ToUtf8 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

export class PublishError extends Error {
  constructor(code, status) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

// The games repository is public: reading works without a token too.
function client(token, fetchFn = globalThis.fetch.bind(globalThis)) {
  const request = async (method, path, body, accept = "application/vnd.github+json") => {
    const res = await fetchFn(`${API}${path}`, {
      method,
      headers: {
        Accept: accept,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        "X-GitHub-Api-Version": "2022-11-28",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 404 && method === "GET") return null;
    if (res.status === 401) throw new PublishError("bad-token", 401);
    if (res.status === 403 || (res.status === 404 && method !== "GET")) throw new PublishError("no-access", res.status);
    if (!res.ok) throw new PublishError("failed", res.status);
    return res;
  };
  const call = async (method, path, body) => (await request(method, path, body))?.json() ?? null;
  return {
    call,
    /** A file as it was at an earlier commit, whatever its size. */
    async readAt(path, ref) {
      const res = await request("GET", `/repos/${REPO}/contents/${encodeURI(path)}?ref=${encodeURIComponent(ref)}`, null, "application/vnd.github.raw+json");
      return res ? res.text() : null;
    },
    /** The branch as it is now: its commit, its tree, and each file's git sha. */
    async snapshot() {
      const ref = await call("GET", `/repos/${REPO}/git/ref/heads/${BRANCH}`);
      if (!ref) throw new PublishError("no-access", 404);
      const commit = await call("GET", `/repos/${REPO}/git/commits/${ref.object.sha}`);
      const tree = await call("GET", `/repos/${REPO}/git/trees/${commit.tree.sha}?recursive=1`);
      if (tree.truncated) throw new PublishError("failed", 0);
      return { head: ref.object.sha, tree: commit.tree.sha, files: new Map(tree.tree.filter((e) => e.type === "blob").map((e) => [e.path, e.sha])) };
    },
    async readBlob(sha) {
      const blob = await call("GET", `/repos/${REPO}/git/blobs/${sha}`);
      return b64ToUtf8(blob?.content || "");
    },
    /**
     * One commit on top of the snapshot: writes [{ path, text } | { path, b64 }]
     * and deletes [path]. Fails (422) if the branch moved on meanwhile.
     */
    async commit(snap, writes, deletes, message) {
      const tree = [];
      for (const w of writes) {
        if (w.b64 != null) {
          const blob = await call("POST", `/repos/${REPO}/git/blobs`, { content: w.b64.replace(/\s/g, ""), encoding: "base64" });
          tree.push({ path: w.path, mode: "100644", type: "blob", sha: blob.sha });
        } else tree.push({ path: w.path, mode: "100644", type: "blob", content: w.text });
      }
      for (const path of deletes) tree.push({ path, mode: "100644", type: "blob", sha: null });
      const made = await call("POST", `/repos/${REPO}/git/trees`, { base_tree: snap.tree, tree });
      const commit = await call("POST", `/repos/${REPO}/git/commits`, { message, tree: made.sha, parents: [snap.head] });
      await call("PATCH", `/repos/${REPO}/git/refs/heads/${BRANCH}`, { sha: commit.sha });
    },
  };
}

// Git's name for a file's content, to tell what changed without reading it.
const enc = new TextEncoder();
const bytesOf = (f) => (f.b64 != null ? Uint8Array.from(atob(f.b64.replace(/\s/g, "")), (c) => c.charCodeAt(0)) : enc.encode(f.text));
async function gitSha(bytes) {
  const head = enc.encode(`blob ${bytes.length}\0`);
  const all = new Uint8Array(head.length + bytes.length);
  all.set(head);
  all.set(bytes, head.length);
  return [...new Uint8Array(await crypto.subtle.digest("SHA-1", all))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Someone else committed between our reading and writing: read again and redo.
async function retrying(work) {
  for (let tries = 1; ; tries++) {
    try {
      return await work();
    } catch (e) {
      if (!(e instanceof PublishError) || e.status !== 422 || tries >= 3) throw e;
    }
  }
}

async function readList(gh, snap) {
  if (!snap.files.has("games.json")) return [];
  try {
    const list = JSON.parse(await gh.readBlob(snap.files.get("games.json")));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
const listText = (games) => JSON.stringify(games, null, 1) + "\n";

/** Can this token write to the games repository? */
export async function checkToken(token, fetchFn) {
  const repo = await client(token, fetchFn).call("GET", `/repos/${REPO}`);
  if (!repo) throw new PublishError("no-access", 404);
  if (!repo.permissions?.push) throw new PublishError("read-only", 200);
  return true;
}

/** Is there a game in this folder on the site? */
export async function gameExists(slug, { token = "", fetchFn } = {}) {
  return !!(await client(token, fetchFn).call("GET", `/repos/${REPO}/contents/${encodeURI(slug)}/game.json`));
}

/**
 * Write a game's files. files: [{ name, text }] inside the game's folder
 * ({ name, b64 } for a picture); remove: names to take down. Also updates
 * games.json. All in one commit, so the site rebuilds once and never shows
 * half a game. Returns the names that changed.
 */
export async function publishFiles(token, slug, files, entry, { fetchFn, remove = [], kind = "Publish", from = "" } = {}) {
  const gh = client(token, fetchFn);
  return retrying(async () => {
    const snap = await gh.snapshot();
    const writes = [];
    const changed = [];
    for (const f of files) {
      const path = `${slug}/${f.name}`;
      if (snap.files.get(path) === (await gitSha(bytesOf(f)))) continue; // unchanged
      writes.push({ path, text: f.text, b64: f.b64 ?? null });
      changed.push(f.name);
    }
    const gone = remove.filter((name) => snap.files.has(`${slug}/${name}`));
    let games = await readList(gh, snap);
    // The date moves only when the game itself changed.
    const before = games.find((g) => g.slug === slug);
    const updated = changed.length || gone.length || !before?.updated ? new Date().toISOString() : before.updated;
    const created = before?.created || before?.updated || updated;
    games = [{ slug, ...entry, created, updated }, ...games.filter((g) => g.slug !== slug)];
    const list = listText(games);
    const listed = snap.files.get("games.json") !== (await gitSha(enc.encode(list)));
    if (!writes.length && !gone.length && !listed) return [];
    if (listed) writes.push({ path: "games.json", text: list });
    const what = changed.length || gone.length ? `${kind} ${slug}: ${changed.join(", ")}${gone.length ? `; remove ${gone.join(", ")}` : ""}${from ? ` (from ${from})` : ""}` : `List ${slug}`;
    await gh.commit(snap, writes, gone.map((name) => `${slug}/${name}`), what);
    return [...changed, ...gone, ...(listed ? ["games.json"] : [])];
  });
}

/** Take a game off the site: delete its files and its line in games.json, in one commit. */
export async function unpublish(token, slug, names, { fetchFn } = {}) {
  const gh = client(token, fetchFn);
  return retrying(async () => {
    const snap = await gh.snapshot();
    const gone = names.filter((name) => snap.files.has(`${slug}/${name}`));
    const games = await readList(gh, snap);
    const kept = games.filter((g) => g.slug !== slug);
    const listed = kept.length !== games.length;
    if (!gone.length && !listed) return;
    await gh.commit(snap, listed ? [{ path: "games.json", text: listText(kept) }] : [], gone.map((name) => `${slug}/${name}`), gone.length ? `Remove ${slug}/${gone.join(", ")}` : `Unlist ${slug}`);
  });
}

// Every publish leaves commits in the games repository, one per file, so its
// history is the game's list of versions.
const KINDS = { Publish: "publish", Restore: "restore" };
const VERSION_GAP = 3 * 60 * 1000; // one publish writes its files within this

/** The commits that touched a game's folder, newest first (at most 100). */
export async function listCommits(slug, { token = "", fetchFn } = {}) {
  const list = await client(token, fetchFn).call("GET", `/repos/${REPO}/commits?path=${encodeURIComponent(slug)}&per_page=100`);
  return Array.isArray(list) ? list : [];
}

/**
 * Commits → versions, newest first: { sha, at, kind, files, from }. Commits
 * made close together are one publish; sha is its last commit. Taking down
 * game.json takes the game off the site; taking down another file is part of
 * the publish around it (a game without a passphrase loses its organisers' page).
 */
export function groupVersions(commits, slug) {
  const out = [];
  for (const c of commits) {
    const msg = String(c.commit?.message || "");
    // One file a commit before, several since: "Publish g: game.json, index.html; remove organisers.html".
    const m = msg.match(/^(Publish|Restore|Remove) ([^:/\s]+)[:/] ?([^;(\n]*)/);
    if (!m || (slug && m[2] !== slug)) continue;
    const at = Date.parse(c.commit?.committer?.date || c.commit?.author?.date || "") || 0;
    const files = m[3].split(",").map((f) => f.trim()).filter(Boolean);
    const kind = m[1] === "Remove" ? (files.includes("game.json") ? "remove" : "drop") : KINDS[m[1]];
    const from = msg.match(/\(from ([0-9a-f]{7,40})\)/)?.[1] || "";
    const last = out[out.length - 1];
    // Newest first: this commit is older than the last one seen.
    if (last && last.oldest - at <= VERSION_GAP && (last.kind === kind || kind === "drop" || last.kind === "drop")) {
      last.oldest = at;
      if (kind === "drop") continue;
      if (last.kind === "drop") Object.assign(last, { kind, files: [], from });
      for (const f of files) if (!last.files.includes(f)) last.files.push(f);
      continue;
    }
    out.push({ sha: c.sha, at, oldest: at, kind, files: kind === "drop" ? [] : files, from });
  }
  return out.map(({ oldest, kind, ...v }) => ({ ...v, kind: kind === "drop" ? "remove" : kind }));
}

/**
 * Put an earlier version back on the site: its files as they were at that
 * commit; files it didn't have are taken down. Returns the names that changed.
 */
export async function restoreVersion(token, slug, sha, entry, { fetchFn, names = ["game.json", "index.html", "organisers.html"] } = {}) {
  const gh = client(token, fetchFn);
  const files = [];
  const remove = [];
  for (const name of names) {
    const text = await gh.readAt(`${slug}/${name}`, sha);
    if (text == null) remove.push(name);
    else files.push({ name, text });
  }
  if (!files.some((f) => f.name === "game.json")) throw new PublishError("no-version", 404);
  return publishFiles(token, slug, files, entry, { fetchFn, remove, kind: "Restore", from: sha.slice(0, 7) });
}

/** The address of a version's files on GitHub. */
export const versionUrl = (slug, sha) => `https://github.com/${REPO}/tree/${sha}/${slug}`;

/** The addresses of a published game. */
export const gameUrls = (slug, playBase) => ({
  page: `${SITE}${slug}/`,
  organisers: `${SITE}${slug}/organisers.html`,
  data: `${SITE}${slug}/game.json`,
  play: `${playBase}?g=${encodeURIComponent(slug)}`,
  station: (i) => `${playBase}?g=${encodeURIComponent(slug)}&s=${i + 1}`,
});
