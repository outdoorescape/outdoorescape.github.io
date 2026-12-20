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
