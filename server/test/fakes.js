// Stand-ins for Cloudflare's D1 (an SQLite database) and R2 (file storage),
// so the server can be tested in Node without an account.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

export function fakeD1() {
  const db = new DatabaseSync(":memory:");
  const dir = new URL("../migrations/", import.meta.url);
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) db.exec(readFileSync(new URL(f, dir), "utf8"));
  const statement = (sql, args = []) => ({
    bind: (...a) => statement(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => {
      const r = db.prepare(sql).run(...args);
      return { meta: { changes: Number(r.changes) } };
    },
  });
  return { prepare: (sql) => statement(sql), raw: db };
}

export function fakeR2() {
  const files = new Map();
  const binary = (v) => v instanceof ArrayBuffer || ArrayBuffer.isView(v);
  return {
    files,
    meta: new Map(),
    types: new Map(),
    async put(key, value, opts = {}) {
      files.set(key, binary(value) ? new Uint8Array(value.buffer ? value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength) : value) : String(value));
      this.meta.set(key, opts.customMetadata || {});
      this.types.set(key, opts.httpMetadata || {});
    },
    get(key) {
      if (!files.has(key)) return Promise.resolve(null);
      const v = files.get(key);
      const bytes = () => (typeof v === "string" ? new TextEncoder().encode(v) : v);
      return Promise.resolve({
        text: async () => (typeof v === "string" ? v : new TextDecoder().decode(v)),
        arrayBuffer: async () => bytes().slice().buffer,
        body: bytes(),
        size: bytes().length,
        customMetadata: this.meta.get(key) || {},
        httpMetadata: this.types.get(key) || {},
      });
    },
    async head(key) {
      return files.has(key) ? { key, customMetadata: this.meta.get(key) || {}, httpMetadata: this.types.get(key) || {} } : null;
    },
    async delete(key) {
      files.delete(key);
      this.meta.delete(key);
      this.types.delete(key);
    },
    // One page holds everything here.
    async list({ prefix = "" } = {}) {
      const objects = [...files.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, customMetadata: this.meta.get(key) || {} }));
      return { objects, truncated: false };
    },
  };
}

// GitHub's API for the games repository, as far as publishing uses it: the
// contents API for reading, and the Git data API (blobs, trees, commits,
// refs) for writing several files in one commit. Files are kept as base64;
// every commit keeps the files as they were then.
export function fakeGithub({ token = "gh-secret", push = true } = {}) {
  const gitSha = (b64) => {
    const bytes = Buffer.from(b64, "base64");
    return createHash("sha1").update(Buffer.concat([Buffer.from(`blob ${bytes.length}\0`), bytes])).digest("hex");
  };
  const blobs = new Map(); // git sha → base64
  const trees = new Map(); // tree sha → Map(path → base64)
  const commits = new Map(); // sha → { sha, message, date, tree, parent }
  const order = []; // commit shas, newest first
  let n = 0;
  const id = (p) => `${p}${(++n).toString(16)}`.padEnd(40, "0");
  const root = id("t");
  trees.set(root, new Map());
  const first = { sha: id("c"), message: "Start", date: new Date().toISOString(), tree: root, parent: null };
  commits.set(first.sha, first);
  const gh = { calls: [], head: first.sha, files: new Map(), commits: order };
  gh.text = (p) => (gh.files.has(p) ? Buffer.from(gh.files.get(p), "base64").toString("utf8") : null);
  const filesAt = (sha) => trees.get(commits.get(sha)?.tree);

  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  gh.fetch = async (url, init = {}) => {
    const h = init.headers || {};
    const method = init.method || "GET";
    gh.calls.push({ url, method, auth: h.Authorization, agent: h["User-Agent"] });
    // A public repository: reading needs no token, but a wrong one is refused.
    if (h.Authorization ? h.Authorization !== `Bearer ${token}` : method !== "GET") return json({ message: "Bad credentials" }, 401);
    const u = new URL(url);
    const p = decodeURIComponent(u.pathname.replace(/^\/repos\/[^/]+\/[^/]+/, ""));
    const body = init.body ? JSON.parse(init.body) : null;
    let m;
    if (p === "") return json({ permissions: { push }, default_branch: "main" });
    if (p === "/git/ref/heads/main") return json({ object: { sha: gh.head } });
    if ((m = /^\/git\/commits\/(\w+)$/.exec(p))) {
      const c = commits.get(m[1]);
      return c ? json({ sha: c.sha, tree: { sha: c.tree } }) : json({}, 404);
    }
    if ((m = /^\/git\/trees\/(\w+)$/.exec(p)) && method === "GET") {
      const t = trees.get(m[1]);
      return t ? json({ truncated: false, tree: [...t].map(([path, b64]) => ({ path, type: "blob", mode: "100644", sha: gitSha(b64) })) }) : json({}, 404);
    }
    if ((m = /^\/git\/blobs\/(\w+)$/.exec(p))) return blobs.has(m[1]) ? json({ content: blobs.get(m[1]), encoding: "base64" }) : json({}, 404);
    if (p === "/git/blobs" && method === "POST") {
      const sha = gitSha(body.content);
      blobs.set(sha, body.content);
      return json({ sha }, 201);
    }
    if (p === "/git/trees" && method === "POST") {
      const t = new Map(trees.get(body.base_tree));
      for (const e of body.tree) {
        if (e.sha === null) t.delete(e.path);
        else if (e.content !== undefined) t.set(e.path, Buffer.from(e.content, "utf8").toString("base64"));
        else if (blobs.has(e.sha)) t.set(e.path, blobs.get(e.sha));
        else return json({ message: "no blob" }, 422);
      }
      for (const b64 of t.values()) blobs.set(gitSha(b64), b64);
      const sha = id("t");
      trees.set(sha, t);
      return json({ sha }, 201);
    }
    if (p === "/git/commits" && method === "POST") {
      const c = { sha: id("c"), message: body.message, date: new Date().toISOString(), tree: body.tree, parent: body.parents[0] };
      commits.set(c.sha, c);
      return json({ sha: c.sha }, 201);
    }
    if (p === "/git/refs/heads/main" && method === "PATCH") {
      const c = commits.get(body.sha);
      if (!c || c.parent !== gh.head) return json({ message: "Update is not a fast forward" }, 422);
      gh.head = c.sha;
      order.unshift(c.sha);
      gh.files = new Map(trees.get(c.tree));
      return json({ object: { sha: c.sha } });
    }
    if (p === "/commits") {
      const folder = `${u.searchParams.get("path")}/`;
      const touched = (c) => {
        const now = trees.get(c.tree);
        const before = c.parent ? filesAt(c.parent) : new Map();
        return [...new Set([...now.keys(), ...before.keys()])].some((k) => k.startsWith(folder) && now.get(k) !== before.get(k));
      };
      return json(order.map((sha) => commits.get(sha)).filter(touched).map((c) => ({ sha: c.sha, commit: { message: c.message, committer: { date: c.date } } })));
    }
    if ((m = /^\/contents\/(.+)$/.exec(p)) && method === "GET") {
      const ref = u.searchParams.get("ref");
      const from = ref ? filesAt(ref) : gh.files;
      if (!from?.has(m[1])) return json({ message: "Not Found" }, 404);
      if (String(h.Accept).includes("raw")) return new Response(Buffer.from(from.get(m[1]), "base64"));
      return json({ sha: gitSha(from.get(m[1])), content: from.get(m[1]) });
    }
    return json({ message: `fake: ${method} ${p}` }, 404);
  };
  /** Put a file on the site as if from before (one commit). */
  gh.seed = (path, text) => {
    const t = new Map(gh.files);
    t.set(path, Buffer.from(text, "utf8").toString("base64"));
    const tree = id("t");
    trees.set(tree, t);
    const c = { sha: id("c"), message: `Seed ${path}`, date: new Date().toISOString(), tree, parent: gh.head };
    commits.set(c.sha, c);
    order.unshift(c.sha);
    gh.head = c.sha;
    gh.files = t;
  };
  return gh;
}
