// Photos on the server, as publishing and saving use them: against the
// server's own code in memory.
import { beforeAll, describe, expect, it } from "vitest";
import { handle } from "../../../server/src/app.js";
import { fakeD1, fakeR2 } from "../../../server/test/fakes.js";

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const env = { DB: fakeD1(), FILES: fakeR2(), GOOGLE_CLIENT_ID: "c", ALLOWED_ORIGINS: "" };
let posts = 0;
const fetcher = async (url, init = {}) => {
  if (init.method === "POST") posts++;
  return handle(new Request(url, init), env, {});
};
// A JPEG's first bytes, and enough after them to count as a photo in a page.
const photo = (fill) => `data:image/jpeg;base64,${btoa(String.fromCharCode(0xff, 0xd8, 0xff, 0xe0) + fill.repeat(30000))}`;

let P, acc;
beforeAll(async () => {
  (await import("./api.js")).configure({ server: "https://api.test", fetcher });
  acc = await import("./account.js");
  P = await import("./photos.js");
  // Someone signed in, straight in the database.
  env.DB.raw.prepare("INSERT INTO users (id, google_sub, email, name, role, created) VALUES ('u1', 'g', 'd@x.org', 'Dana', 'member', 1)").run();
  const token = "t".repeat(40);
  const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)))].map((b) => b.toString(16).padStart(2, "0")).join("");
  env.DB.raw.prepare("INSERT INTO sessions (hash, user_id, created, expires) VALUES (?, 'u1', 1, ?)").run(hash, Date.now() + 1e9);
  Object.assign(acc.account, { token, user: { id: "u1" } });
});

describe("photos in published pages", () => {
  it("puts each photo on the server once and links to it", async () => {
    const a = photo("a");
    const b = photo("b");
    const icon = "data:image/png;base64,iVBORw0KGgo="; // small: stays
    const pages = [`<img src="${a}"><img src="${icon}">`, `<div style="background:url(${a})"></div><img src="${b}">`];
    expect(pages.every(P.hasPhotos)).toBe(true);
    const { texts, count } = await P.linkPhotos(pages);
    expect(count).toBe(2);
    expect(posts).toBe(2);
    const idA = await P.photoId(a);
    expect(texts[0]).toBe(`<img src="https://api.test/photos/${idA}"><img src="${icon}">`);
    expect(texts[1]).toContain(`url(https://api.test/photos/${idA})`);
    expect(texts.some(P.hasPhotos)).toBe(false);
    // The server has them, and gives them back as they were.
    expect(await P.fetchPhoto(idA)).toBe(a);
    // Again: already there for a while, nothing is sent.
    await P.linkPhotos(pages);
    expect(posts).toBe(2);
  });

  it("asks for a sign-in to put photos on the server", async () => {
    const token = acc.account.token;
    acc.account.token = "";
    await expect(P.sendPhoto(photo("c"))).rejects.toMatchObject({ code: "signed-out" });
    acc.account.token = token;
  });
});
