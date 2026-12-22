// Stand-ins for Cloudflare's D1 (an SQLite database) and R2 (file storage),
// so the server can be tested in Node without an account.
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

export function fakeD1() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../migrations/0001_init.sql", import.meta.url), "utf8"));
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
