// A try-out from the studio (play.html?try=<id>): the game the studio built
// and kept in this browser, with the tester's notes. See events/tryout.js.

export const tryKey = (id) => `outdoorescape.try.${id}`;
export const tryGameId = (id) => `try-${id}`;

/** The try-out play.html?try=<id> asks for, or null. */
export function readTry(search, storage = localStorage) {
  const id = new URLSearchParams(search).get("try");
  if (!id || !/^[a-z0-9]+$/.test(id)) return null;
  try {
    const game = JSON.parse(storage.getItem(tryKey(id)));
    return game?.meta && Array.isArray(game.boxes) ? game : null;
  } catch {
    return null;
  }
}

/**
 * Keep a try-out fetched from the server (a short link), so it plays on
 * after the server has let it go. Earlier ones go. False if there's no room.
 */
export function keepTry(id, game, storage = localStorage) {
  for (const key of Object.keys(storage)) if (key.startsWith("outdoorescape.try.")) storage.removeItem(key);
  try {
    storage.setItem(tryKey(id), JSON.stringify(game));
    return true;
  } catch {
    return false;
  }
}
