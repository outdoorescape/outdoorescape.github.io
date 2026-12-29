// "Try the game": the whole phone game, built here and played on this
// computer before anything is published. It is kept in this browser under
// its own id, so trying it never mixes with the real game's progress, and
// it carries what the tester needs: each station's answers and places.
import { buildPlay, huntTagsOf, releaseOf, tryLink } from "../play/gamelink.js";
import { lockTypeOf } from "./flow.js";
import { settingsOf } from "./events.js";
import { tryGameId, tryKey } from "../play/trymode.js";

export { readTry, tryGameId, tryKey } from "../play/trymode.js";

/** What the tester sees beside each station: never part of a published game. */
export function testNotes(event) {
  return event.stations.map((st) => ({
    answer: st.answer || "",
    code: st.code || "",
    lock: lockTypeOf(st),
    place: st.place || "",
    arrive: st.arrive ? st.arriveAt || "" : "",
    release: releaseOf(st),
    // A tag hunt: each piece's tag code, so the tester can pretend to touch it.
    pieces: huntTagsOf(st).map((p) => p?.code || ""),
  }));
}

// A try-out shows its answers, so its keys needn't be slow to guess: quick
// keys make it build (and open) at once.
export const TRY_ITER = 100;

/**
 * Build the try-out and keep it in this browser; returns play.html's address
 * for it, which holds the game (without the puzzle pages) for a phone too.
 * sheets: each station's puzzle pages (as published), css their styles.
 */
export async function prepareTry(event, { nameOf = () => "", sheets = [], css = "", base = new URL("play.html", location.href).href, storage = localStorage } = {}) {
  const id = event.play?.id;
  if (!id) throw new Error("no game id");
  const copy = { ...event, play: { ...event.play, id: tryGameId(id) } };
  const opts = { nameOf, settingsOf: settingsOf(event), iter: TRY_ITER };
  const [built, bare] = await Promise.all([buildPlay(copy, { ...opts, sheets }), sheets.some((s) => s?.length) ? buildPlay(copy, opts) : null]);
  const test = testNotes(event);
  const game = { meta: built.meta, boxes: built.boxes, css, test };
  // Start over each time, and drop what earlier try-outs left behind: their
  // progress, and other games' try-outs (each a few hundred KB, which would
  // fill the browser's storage as more games are tried).
  storage.removeItem(`outdoorescape.play.${tryGameId(id)}`);
  for (const key of Object.keys(storage)) if (key.startsWith("outdoorescape.play.try-") || key.startsWith("outdoorescape.try.")) storage.removeItem(key);
  try {
    storage.setItem(tryKey(id), JSON.stringify(game));
  } catch {
    // Too big with the puzzle pages: try without them.
    if (!sheets.length) throw new Error("no room");
    return prepareTry(event, { nameOf, base, storage });
  }
  return tryLink(base.split("#")[0].split("?")[0], id, bare || built, test);
}

/**
 * A short link for a phone: the try-out (with its puzzle pages) left on the
 * server for a few minutes, where the phone fetches it. send(game) → { id, expires }.
 * Returns { url, expires }.
 */
export async function shortTry(id, { send, base = new URL("play.html", location.href).href, storage = localStorage } = {}) {
  const game = JSON.parse(storage.getItem(tryKey(id)));
  const left = await send(game);
  return { url: `${base.split("#")[0].split("?")[0]}?try=${encodeURIComponent(left.id)}`, expires: left.expires };
}
