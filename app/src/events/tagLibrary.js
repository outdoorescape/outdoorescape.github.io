// "My NFC tags": the tags the organisers know by name (a crag's tag at the
// foot of a route, a tag fixed to the gate), to use again in any game
// without reading them again. A tag is known by its key (play/nfc.js tagKey,
// from its serial number), so this works for tags already in place.
//
// Two sources, merged: the tags read on this device (kept here), and the
// tags used in any event's stations, which travel with the events (the
// account keeps them in step between devices). So a tag read on an Android
// phone shows up on the computer once its event has synced.
import { reactive } from "vue";

const KEY = "outdoorescape.nfc.tags.v1";

function load(storage) {
  try {
    const list = JSON.parse(storage.getItem(KEY));
    return Array.isArray(list) ? list.filter((t) => t?.key) : [];
  } catch {
    return [];
  }
}

export const tagStore = reactive({ list: load(globalThis.localStorage || { getItem: () => null }) });

function save(storage = globalThis.localStorage) {
  try {
    storage?.setItem(KEY, JSON.stringify(tagStore.list));
  } catch {
    // no room: the tags still live in the events that use them
  }
}

/** Keep a tag just read: a new one is added; a known one keeps its name. */
export function rememberTag({ key, label = "", links = [] }) {
  if (!key) return;
  const known = tagStore.list.find((t) => t.key === key);
  if (known) {
    if (!known.label && label) known.label = label;
  } else tagStore.list.push({ key, label, links: links.slice(0, 2), added: Date.now() });
  save();
}

/** A new name for a tag, here and in every station that uses it. */
export function renameTag(key, label, events = []) {
  const known = tagStore.list.find((t) => t.key === key);
  if (known) known.label = label;
  else tagStore.list.push({ key, label, links: [], added: Date.now() });
  for (const { tag } of usesOf(events, key)) tag.label = label;
  save();
}

/** Forget a tag on this device (one still used in an event stays, from there). */
export function forgetTag(key) {
  tagStore.list = tagStore.list.filter((t) => t.key !== key);
  save();
}

// Every tag a station holds: a hidden station's, and each tag hunt piece's.
function* tagsIn(st) {
  for (const tag of st?.nfcTags || []) yield { tag, piece: -1 };
  const pieces = st?.tagHunt?.pieces || [];
  for (let k = 0; k < pieces.length; k++) for (const tag of pieces[k]?.tags || []) yield { tag, piece: k };
}

/** Where a tag is used: [{ event, station, piece, tag }]. */
export function usesOf(events, key) {
  const out = [];
  for (const event of events) for (const station of event.stations || []) for (const { tag, piece } of tagsIn(station)) if (tag.key === key) out.push({ event, station, piece, tag });
  return out;
}

/**
 * All the tags known: [{ key, label, links, uses }], those read on this
 * device first (newest first), then those only met in events; uses: how
 * many stations hold it.
 */
export function knownTags(events, list = tagStore.list) {
  const byKey = new Map();
  for (const t of [...list].sort((a, b) => (b.added || 0) - (a.added || 0))) byKey.set(t.key, { key: t.key, label: t.label || "", links: t.links || [], uses: 0 });
  for (const event of events) {
    for (const st of event.stations || []) {
      for (const { tag } of tagsIn(st)) {
        if (!tag?.key) continue;
        const known = byKey.get(tag.key) || { key: tag.key, label: "", links: tag.links || [], uses: 0 };
        if (!known.label && tag.label) known.label = tag.label;
        known.uses++;
        byKey.set(tag.key, known);
      }
    }
  }
  return [...byKey.values()];
}
