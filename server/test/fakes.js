// Stand-ins for Cloudflare's D1 (an SQLite database) and R2 (file storage),
// so the server can be tested in Node without an account.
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
  return {
    files,
    put: async (key, value) => void files.set(key, String(value)),
    get: async (key) => (files.has(key) ? { text: async () => files.get(key) } : null),
    delete: async (key) => void files.delete(key),
  };
}

// GitHub's contents API for the games repository, as far as publishing uses
// it: files kept as base64, each change a commit whose files can be read back.
export function fakeGithub({ token = "gh-secret" } = {}) {
  const files = new Map();
  const commits = new Map();
  const calls = [];
  let n = 0;
  const gh = { files, calls, head: "", text: (p) => (files.has(p) ? Buffer.from(files.get(p), "base64").toString("utf8") : null) };
  const commit = () => {
    gh.head = (++n).toString(16).padStart(7, "0");
    commits.set(gh.head, new Map(files));
  };
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  gh.fetch = async (url, init = {}) => {
    const h = init.headers || {};
    calls.push({ url, method: init.method, auth: h.Authorization, agent: h["User-Agent"] });
    if (h.Authorization !== `Bearer ${token}`) return json({ message: "Bad credentials" }, 401);
    const u = new URL(url);
    const m = /^\/repos\/[^/]+\/[^/]+\/contents\/(.+)$/.exec(u.pathname);
    if (!m) return json({ permissions: { push: true } });
    const path = decodeURI(m[1]);
    const ref = u.searchParams.get("ref");
    if (init.method === "GET") {
      const from = ref ? commits.get(ref) : files;
      if (!from?.has(path)) return json({ message: "Not Found" }, 404);
      if (String(h.Accept).includes("raw")) return new Response(Buffer.from(from.get(path), "base64"));
      return json({ sha: `sha-${path}-${n}`, content: from.get(path) });
    }
    const body = JSON.parse(init.body);
    if (init.method === "PUT") files.set(path, body.content);
    if (init.method === "DELETE") files.delete(path);
    commit();
    return json({});
  };
  return gh;
}
