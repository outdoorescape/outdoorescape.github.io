// After publishing, GitHub builds the games site again before the new files
// are served (about half a minute, sometimes more). Until then the game's
// address shows the old version, or "not found" for a new game. This waits
// until the site serves what was just published.

/**
 * Resolves true once `url` serves `text`, false after `timeout` ms.
 * stop(): a function that returns true to give up early (another publish began).
 */
export async function waitUntilLive({ url, text }, { every = 5000, timeout = 4 * 60 * 1000, stop = () => false, fetchFn = (...a) => fetch(...a), sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const end = Date.now() + timeout;
  let n = 0;
  while (Date.now() < end && !stop()) {
    try {
      // A new address each time, so no cache (the site's or the browser's) answers.
      const res = await fetchFn(`${url}?live=${Date.now()}-${++n}`, { cache: "no-store" });
      if (res.ok && (await res.text()) === text) return true;
    } catch {
      // offline for a moment: try again
    }
    await sleep(every);
  }
  return false;
}
