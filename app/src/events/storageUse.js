// How much of the browser's storage the studio uses, and on what: each event
// (its stations' settings and pictures), try-outs, games played on this
// device, challenges opened outside an event, and the rest. Browsers allow
// about five million characters per site, keys included.

export const LIMIT = 5 * 1024 * 1024;

const EVENT = "outdoorescape.event.";
const EVENTS = "outdoorescape.events.v1";
// A try-out, and the progress and typed answers of playing it.
const isTry = (k) => k.startsWith("outdoorescape.try.") || k.startsWith("outdoorescape.play.try-") || k.startsWith("outdoorescape.card.try-");
// A game played on this device: its progress, its typed answers, its look.
const isPlayed = (k) => !isTry(k) && (k.startsWith("outdoorescape.play.") || k.startsWith("outdoorescape.card."));
// A challenge opened on its own, outside an event: outdoorescape.<tool>.v1 and its picture.
const isTool = (k) => /^outdoorescape\.[a-z-]+\.(v\d+|image)$/.test(k) && k !== EVENTS;

function entries(storage) {
  const out = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k != null) out.push([k, storage.getItem(k) || ""]);
  }
  return out;
}

/**
 * { used, limit, share (0–1), events: [{ id, name, size }] largest first,
 *   tryouts, played, tools, other } in characters.
 */
export function storageUse(storage, events = []) {
  let used = 0, tryouts = 0, played = 0, tools = 0;
  const byEvent = new Map(events.map((e) => [e.id, JSON.stringify(e).length]));
  for (const [k, v] of entries(storage)) {
    const n = k.length + v.length;
    used += n;
    if (k === EVENTS) continue;
    if (k.startsWith(EVENT)) {
      const id = k.slice(EVENT.length).split(".")[0];
      if (byEvent.has(id)) {
        byEvent.set(id, byEvent.get(id) + n);
        continue;
      }
    }
    if (isTry(k)) tryouts += n;
    else if (isPlayed(k)) played += n;
    else if (isTool(k)) tools += n;
  }
  const list = events.map((e) => ({ id: e.id, name: e.name, size: byEvent.get(e.id) })).sort((a, b) => b.size - a.size);
  // The rest: the events list's own brackets and commas, settings, the account…
  const other = Math.max(0, used - list.reduce((sum, e) => sum + e.size, 0) - tryouts - played - tools);
  return { used, limit: LIMIT, share: Math.min(1, used / LIMIT), events: list, tryouts, played, tools, other };
}

/** Remove the keys of one kind ("tryouts" or "played"); how many went. */
export function clearKind(storage, kind) {
  const test = kind === "tryouts" ? isTry : kind === "played" ? isPlayed : null;
  if (!test) return 0;
  const gone = entries(storage).map(([k]) => k).filter(test);
  for (const k of gone) storage.removeItem(k);
  return gone.length;
}

/** A size for people: "820 KB", "2.4 MB". */
export function sizeText(chars) {
  return chars < 1024 * 1024 ? `${Math.max(1, Math.round(chars / 1024))} KB` : `${(chars / 1024 / 1024).toFixed(1)} MB`;
}
