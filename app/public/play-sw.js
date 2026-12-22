// Keeps the phone game working without signal. It controls play.html only.
// Installing caches the page and every file it loads (play.html names them
// all); after that the page comes from the network when there is one and
// from the cache when there isn't. Games themselves and the players' progress
// are kept by the page (in the phone's storage), so they need nothing here.
const CACHE = "outdoorescape-play-v1";
const PAGE = new URL("play.html", self.registration.scope).href;

async function cacheShell() {
  const res = await fetch(PAGE, { cache: "no-cache" });
  if (!res.ok) return;
  const html = await res.clone().text();
  const cache = await caches.open(CACHE);
  const saved = await cache.match(PAGE);
  if (saved && (await saved.text()) === html) return; // nothing new
  const files = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => new URL(m[1], PAGE).href);
  await cache.put(PAGE, res);
  await cache.addAll(files);
  // Files of older versions of the page are no longer needed.
  const keep = new Set([PAGE, ...files]);
  for (const req of await cache.keys()) if (!keep.has(req.url)) await cache.delete(req);
}

self.addEventListener("install", (e) => {
  e.waitUntil(cacheShell().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith("outdoorescape-play-") && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

const PHOTOS = "outdoorescape-photos";
async function photo(href) {
  const cache = await caches.open(PHOTOS);
  const hit = await cache.match(href);
  if (hit && Number(hit.headers.get("X-Expires")) > Date.now()) return hit;
  try {
    const res = await fetch(href, { mode: "cors" });
    if (res.ok) await cache.put(href, res.clone());
    else await cache.delete(href);
    return res;
  } catch {
    return hit || Response.error();
  }
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // A game's photos, from the server: kept on the phone for playing without
  // signal, until the server's own copy goes (a month; X-Expires).
  if (/^\/photos\/[0-9a-f]{40}$/.test(url.pathname)) {
    e.respondWith(photo(url.href));
    return;
  }
  if (url.origin !== location.origin) return; // games come from their own site; the page keeps them
  if (req.mode === "navigate") {
    // The page: fresh when online (and kept up to date), the saved one when not.
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) cacheShell().catch(() => {});
          return res;
        })
        .catch(async () => (await caches.match(PAGE)) || Response.error()),
    );
    return;
  }
  if (url.pathname.includes("/assets/")) {
    // Built files never change under the same name.
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
  }
});
