// Events: a named set of stations, each a challenge with its own settings.
// Everything is kept in the browser. An event's list lives under one key;
// each station's settings (and picture) under keys of their own, which the
// challenge's tool reads through its settingsKey prop.
import { reactive, watch } from "vue";
import { CHALLENGES } from "../challenges.js";

const KEY = "outdoorescape.events.v1";

function load() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export const events = reactive(load());

// When each event last changed (its own fields and station list; a station's
// tool settings are kept elsewhere and touch() marks those).
const lastSeen = new Map(events.map((e) => [e.id, snapshot(e)]));
function snapshot(e) {
  const { updated, ...rest } = e;
  return JSON.stringify(rest);
}
watch(
  events,
  () => {
    for (const e of events) {
      const now = snapshot(e);
      if (lastSeen.has(e.id) && lastSeen.get(e.id) !== now) e.updated = Date.now();
      else if (!lastSeen.has(e.id) && !e.updated) e.updated = Date.now();
      lastSeen.set(e.id, now);
    }
    localStorage.setItem(KEY, JSON.stringify(events));
  },
  { deep: true },
);

/** Mark an event as just changed (e.g. a station's tool was edited). */
export function touch(event) {
  if (event) event.updated = Date.now();
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** Where a station's settings are kept; its picture is under `${key}.image`. */
export const stationKey = (eventId, stationId) => `outdoorescape.event.${eventId}.${stationId}`;

export const findEvent = (id) => events.find((e) => e.id === id) || null;
export const challengeOf = (station) => CHALLENGES.find((c) => c.id === station.type) || null;

export function createEvent(name) {
  const event = { id: newId(), name: name.trim(), stations: [], stationTags: true };
  events.push(event);
  return event;
}

function forgetStation(eventId, stationId) {
  const key = stationKey(eventId, stationId);
  localStorage.removeItem(key);
  localStorage.removeItem(`${key}.image`);
}

export function deleteEvent(id) {
  const i = events.findIndex((e) => e.id === id);
  if (i < 0) return;
  for (const st of events[i].stations) forgetStation(id, st.id);
  events.splice(i, 1);
}

/**
 * Add a station of a challenge. It starts from what that challenge's tool
 * holds right now (its own settings and picture), so work done in the tool
 * carries over; the station's copy is then edited on its own.
 */
export function addStation(event, type) {
  const challenge = CHALLENGES.find((c) => c.id === type);
  const station = { id: newId(), type, title: "", location: "", opens: "" };
  const key = stationKey(event.id, station.id);
  const copy = (from, to) => {
    const value = from && localStorage.getItem(from);
    if (!value) return;
    try {
      localStorage.setItem(to, value);
    } catch {
      // A picture too large to copy: the station starts without it.
    }
  };
  copy(challenge?.storageKey, key);
  copy(challenge?.imageKey, `${key}.image`);
  event.stations.push(station);
  return station;
}

export function removeStation(event, stationId) {
  const i = event.stations.findIndex((s) => s.id === stationId);
  if (i < 0) return;
  forgetStation(event.id, stationId);
  event.stations.splice(i, 1);
}

export function moveStation(event, index, by) {
  moveStationTo(event, index, index + by);
}

/** Move the station at `from` to position `to` (for dragging). */
export function moveStationTo(event, from, to) {
  if (from === to || to < 0 || to >= event.stations.length || from < 0 || from >= event.stations.length) return;
  const [st] = event.stations.splice(from, 1);
  event.stations.splice(to, 0, st);
}

// Copy a station's stored settings and picture to another key.
function copyStored(fromKey, toKey) {
  for (const suffix of ["", ".image"]) {
    const value = localStorage.getItem(fromKey + suffix);
    if (value == null) continue;
    try {
      localStorage.setItem(toKey + suffix, value);
    } catch {
      // No room for the picture: the copy goes without it.
    }
  }
}

/** A copy of a station, placed right after it. */
export function duplicateStation(event, index) {
  const from = event.stations[index];
  if (!from) return null;
  const copy = { ...JSON.parse(JSON.stringify(from)), id: newId() };
  copyStored(stationKey(event.id, from.id), stationKey(event.id, copy.id));
  event.stations.splice(index + 1, 0, copy);
  return copy;
}

/** A copy of a whole event, with its stations' settings and pictures. */
export function duplicateEvent(id, name) {
  const from = findEvent(id);
  if (!from) return null;
  const copy = { ...JSON.parse(JSON.stringify(from)), id: newId(), name, stations: [] };
  for (const st of from.stations) {
    const station = { ...JSON.parse(JSON.stringify(st)), id: newId() };
    copyStored(stationKey(from.id, st.id), stationKey(copy.id, station.id));
    copy.stations.push(station);
  }
  events.push(copy);
  return copy;
}

/**
 * A small finished example to start from: three stations that lead one to
 * the next, with their settings, answers and codes filled in.
 */
export function createExampleEvent(lang = "he") {
  const he = lang === "he";
  const event = createEvent(he ? "דוגמה: סוד השיטה" : "Example: the acacia's secret");
  const stations = [
    {
      type: "letter-maze",
      settings: { message: he ? "חפשו מתחת לשיטה" : "Look under the acacia" },
      fields: he
        ? { icon: "🌀", title: "המבוך", location: "נקודת ההתחלה", teaser: "מבוך שהדרך הנכונה בו מספרת לאן ללכת", answer: "מתחת לשיטה", opens: "מוביל לפאוץ' 1 מתחת לשיטה", hints: "רק האותיות שעל הדרך הנכונה נחשבות\nהתחילו מהחץ שבפינה" }
        : { icon: "🌀", title: "The maze", location: "The starting point", teaser: "A maze whose right path says where to go", answer: "under the acacia", opens: "Leads to pouch 1 under the acacia", hints: "Only the letters on the right path count\nStart at the arrow in the corner" },
    },
    {
      type: "word-search",
      settings: { message: he ? "המילה היא מעיין" : "The word is spring" },
      fields: he
        ? { icon: "🔎", title: "התפזורת", location: "בתוך פאוץ' 1", teaser: "מילים מהמדבר, ומסר שנשאר", answer: "מעיין", opens: "המילה לתחנה הבאה", hints: "מחקו כל מילה שמצאתם\nקראו את האותיות שנשארו, שורה אחרי שורה" }
        : { icon: "🔎", title: "The word search", location: "Inside pouch 1", teaser: "Desert words, and a message left over", answer: "spring", opens: "The word for the next station", hints: "Cross out every word you find\nRead the letters left, row by row" },
    },
    {
      type: "lock-code",
      settings: he ? { answer: "מעיין", method: "keypad", digits: "5" } : { answer: "SPRING", method: "keypad", digits: "6" },
      fields: he
        ? { icon: "🔐", title: "המנעול", location: "ליד השיטה", teaser: "מקשי טלפון ישנים", answer: "מעיין", code: "49554", lockType: "digits", lockDigits: "5", opens: "פאוץ' 2: הסיום", hints: "כל אות כתובה על מקש אחד\nמ־ע־י־י־ן" }
        : { icon: "🔐", title: "The lock", location: "By the acacia", teaser: "Old phone keys", answer: "SPRING", code: "777464", lockType: "digits", lockDigits: "6", opens: "Pouch 2: the finale", hints: "Each letter is on one key\nS-P-R-I-N-G" },
    },
  ];
  for (const { type, settings, fields } of stations) {
    const station = { id: newId(), type, title: "", location: "", opens: "", ...fields };
    localStorage.setItem(stationKey(event.id, station.id), JSON.stringify(settings));
    event.stations.push(station);
  }
  return event;
}

// --- Sharing: events in a file, for backup or to hand to a co-organiser -----

export const FILE_FORMAT = "outdoorescape-events";

/** The events (all, or those ids) with every station's settings and picture. */
export function exportEvents(ids = null) {
  const chosen = ids ? events.filter((e) => ids.includes(e.id)) : events;
  return {
    format: FILE_FORMAT,
    version: 1,
    exported: new Date().toISOString(),
    events: chosen.map((e) => ({
      ...JSON.parse(JSON.stringify(e)),
      stations: e.stations.map((st) => {
        const key = stationKey(e.id, st.id);
        let settings = null;
        try {
          settings = JSON.parse(localStorage.getItem(key));
        } catch {
          settings = null;
        }
        return { ...st, settings, image: localStorage.getItem(`${key}.image`) };
      }),
    })),
  };
}

/** A file name for an export: the event's name, or a dated backup. */
export function exportFileName(event) {
  const base = event ? event.name.replace(/[\\/:*?"<>|]+/g, "-").trim() || "event" : `events-${new Date().toISOString().slice(0, 10)}`;
  return `${base}.escape.json`;
}

/** Throws if this isn't an events file. Returns its events. */
export function readEventsFile(data) {
  if (!data || data.format !== FILE_FORMAT || !Array.isArray(data.events)) throw new Error("not-events");
  for (const e of data.events) {
    if (!e || typeof e.id !== "string" || typeof e.name !== "string" || !Array.isArray(e.stations)) throw new Error("not-events");
    for (const st of e.stations) if (!st || typeof st.id !== "string" || typeof st.type !== "string") throw new Error("not-events");
  }
  return data.events;
}

/** Ids of the file's events that are already here. */
export const clashes = (list) => list.filter((e) => findEvent(e.id)).map((e) => e.id);

/**
 * Bring events in from a file. An event already here (same id) is replaced
 * when `replace`, otherwise the file's copy is added beside it.
 * Returns { added, replaced, imagesDropped }.
 */
export function importEvents(list, { replace = false } = {}) {
  const result = { added: 0, replaced: 0, imagesDropped: 0 };
  for (const incoming of list) {
    const here = findEvent(incoming.id);
    const sameIds = !here || replace;
    let at = -1;
    if (here && replace) {
      at = events.indexOf(here);
      deleteEvent(here.id);
      result.replaced++;
    } else {
      result.added++;
    }
    const event = {
      ...incoming,
      id: sameIds ? incoming.id : newId(),
      name: incoming.name,
      stationTags: incoming.stationTags !== false,
      stations: [],
    };
    for (const st of incoming.stations) {
      const { settings, image, ...station } = st;
      if (!sameIds) station.id = newId();
      const key = stationKey(event.id, station.id);
      if (settings) localStorage.setItem(key, JSON.stringify(settings));
      if (image) {
        try {
          localStorage.setItem(`${key}.image`, image);
        } catch {
          result.imagesDropped++;
        }
      }
      event.stations.push({ title: "", location: "", opens: "", ...station });
    }
    if (at >= 0) events.splice(at, 0, event);
    else events.push(event);
  }
  return result;
}

/** Save an object as a JSON file through the browser's download. */
export function downloadJson(data, fileName) {
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
