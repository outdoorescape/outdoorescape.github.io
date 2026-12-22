// A page left open across a deploy still runs the old version, whose parts
// (each loaded when first needed: the events page, a challenge...) are gone
// from the site: loading one fails and the screen stays empty. Reload once to
// get the new version. Not again within a minute (if a part is missing for
// some other reason, the page shouldn't reload forever), and not offline.

const KEY = "outdoorescape.staleReload";

export function shouldReload({ now = Date.now(), last = 0, online = true } = {}) {
  return online && now - last > 60_000;
}

function reloadOnce(event) {
  let last = 0;
  try {
    last = +sessionStorage.getItem(KEY) || 0;
  } catch {
    // no session storage: still reload, once per page
  }
  if (!shouldReload({ last, online: navigator.onLine !== false })) return;
  event?.preventDefault?.();
  try {
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // ignore
  }
  location.reload();
}

const STALE = /dynamically imported module|Importing a module script failed|error loading dynamically imported module/i;

export function installStaleReload() {
  // Vite's own signal that a part failed to load.
  window.addEventListener("vite:preloadError", reloadOnce);
  // The browser's, for parts loaded without Vite's helper.
  window.addEventListener("unhandledrejection", (e) => {
    if (STALE.test(String(e.reason?.message || e.reason || ""))) reloadOnce(e);
  });
}
