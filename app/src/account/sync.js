// Events kept in the account: each event saved there carries
// event.server = { user, version, saved }, where `saved` is the event's
// `updated` time when it was last saved. A change on this computer is saved a
// moment later; a change made elsewhere meanwhile (another computer, another
// tab) is caught by the version and left for the person to choose.
import { nextTick, reactive, watch } from "vue";
import { account, sessionEnded, updateUser } from "./account.js";
import { api } from "./api.js";
import { events, exportEvents, findEvent, importEvents, stationKey } from "../events/events.js";
import { fetchPhoto, isPhoto, photoId, sendPhoto } from "./photos.js";

export const sync = reactive({
  busy: 0, // saves under way
  error: "", // the last failure's code, until a save works
  remote: [], // the account's list: [{ id, name, version, updated, size, role, owner, updatedBy }]
  checked: 0, // when the list was last fetched
  photosGone: 0, // photos the account no longer had (a month went by) when events were brought here
});

const mine = (ev) => !!account.user && ev.server?.user === account.user.id;
/** Saved in the account, but changed here since. */
export const unsaved = (ev) => mine(ev) && !ev.server.conflict && (ev.updated || 0) > (ev.server.saved || 0);
/** Only on this computer: not (yet) in this account. */
export const localOnly = () => (account.user ? events.filter((ev) => !mine(ev)) : []);
/** In the account but not on this computer. */
export const missingHere = () => sync.remote.filter((r) => !findEvent(r.id));
export const conflicts = () => events.filter((ev) => mine(ev) && ev.server.conflict);

function failed(e) {
  if (e.status === 401) sessionEnded();
  sync.error = e.code || "server";
}

// The event as the server keeps it: the export bundle, without what only
// this computer needs to know, and each station's photo by its id (sent to
// the server apart, where it's kept a month; this computer keeps its own copy).
async function bundleOf(ev) {
  const { server, ...rest } = exportEvents([ev.id]).events[0];
  for (const st of rest.stations) {
    if (!isPhoto(st.image)) continue;
    const { id } = await sendPhoto(st.image, { days: 7 });
    st.photo = { id };
    st.image = null;
  }
  return rest;
}

/** Save one event to the account. force: over whatever version is there. */
export async function saveEvent(ev, { force = false } = {}) {
  if (!account.user) return false;
  const base = force ? ev.server?.conflict ?? ev.server?.version ?? 0 : ev.server?.user === account.user.id ? ev.server.version : 0;
  const stamp = ev.updated || Date.now();
  sync.busy++;
  try {
    const { version } = await api(`/events/${ev.id}`, { method: "PUT", body: { event: await bundleOf(ev), version: base }, token: account.token });
    ev.server = { user: account.user.id, version, saved: stamp, ...(ev.server?.role ? { role: ev.server.role } : {}) };
    sync.error = "";
    return true;
  } catch (e) {
    if (e.code === "changed") ev.server = { ...(ev.server || { user: account.user.id, saved: 0 }), user: account.user.id, version: ev.server?.version ?? 0, conflict: e.data.version };
    else failed(e);
    return false;
  } finally {
    sync.busy--;
  }
}

/** Save every event on this computer that isn't in the account yet. */
export async function saveAllHere() {
  let ok = 0;
  for (const ev of localOnly()) if (await saveEvent(ev)) ok++;
  return ok;
}

/** The account's list of events. */
export async function refresh() {
  if (!account.user) return;
  try {
    sync.remote = (await api("/events", { token: account.token })).events;
    sync.checked = Date.now();
    // What the account may do (publish, for one), and its news, can change on the server.
    updateUser((await api("/me", { token: account.token })).user);
    // Saved since from elsewhere (a co-organiser, another computer), and not
    // changed here: take the newer copy. Changed here too, the next save
    // finds the clash and asks.
    const listed = new Set();
    for (const r of sync.remote) {
      listed.add(r.id);
      let ev = findEvent(r.id);
      if (ev && mine(ev) && !ev.server.conflict && r.version > ev.server.version && !unsaved(ev)) ev = await bringHere(r.id);
      if (ev && mine(ev)) ev.server.role = r.role;
    }
    // Shared with me before, and no longer (the owner took me off, or deleted
    // it): this copy stays here, but stops being saved to the account.
    for (const ev of events) if (mine(ev) && ev.server.role === "organiser" && !listed.has(ev.id)) ev.server = null;
    sync.error = "";
  } catch (e) {
    failed(e);
  }
}

/** Bring an event from the account onto this computer (replacing the copy here). */
export async function bringHere(id) {
  const { version, event } = await api(`/events/${id}`, { token: account.token });
  // The photos: this computer's own copy when it has it, otherwise the
  // server's (gone once its month is up: then it's chosen again).
  const here = new Map();
  const local = findEvent(id);
  for (const st of local?.stations || []) {
    const img = localStorage.getItem(`${stationKey(id, st.id)}.image`);
    if (isPhoto(img)) here.set(await photoId(img), img);
  }
  for (const st of event.stations || []) {
    if (st.image || !st.photo?.id) continue;
    st.image = here.get(st.photo.id) || (await fetchPhoto(st.photo.id));
    if (!st.image) sync.photosGone++;
  }
  importEvents([event], { replace: true });
  // The events list notes the change it sees; after that, this copy is
  // exactly the account's.
  await nextTick();
  const ev = findEvent(id);
  ev.updated ||= Date.now();
  const role = sync.remote.find((r) => r.id === id)?.role;
  ev.server = { user: account.user.id, version, saved: ev.updated, ...(role ? { role } : {}) };
  return ev;
}

export async function bringAllHere() {
  let n = 0;
  for (const r of missingHere()) {
    try {
      await bringHere(r.id);
      n++;
    } catch (e) {
      failed(e);
    }
  }
  return n;
}

/** Remove an event from the account (before deleting it here). */
export async function deleteFromAccount(ev) {
  if (!mine(ev)) return;
  await api(`/events/${ev.id}?version=${ev.server.version}`, { method: "DELETE", token: account.token });
  sync.remote = sync.remote.filter((r) => r.id !== ev.id);
}

// Saving changes as they happen, a moment after the last one.
let timer = null;
let started = false;
export function startSync({ delay = 2500 } = {}) {
  if (started) return;
  started = true;
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      for (const ev of events.filter(unsaved)) await saveEvent(ev);
    }, delay);
  };
  watch(() => events.map((ev) => `${ev.id}:${ev.updated}`).join(), later);
  watch(
    () => account.user?.id,
    (id) => {
      if (id) refresh().then(later);
      else sync.remote = [];
    },
    { immediate: true },
  );
  // Look again now and then while the studio is in view, and on coming back to it.
  if (typeof document !== "undefined") {
    const again = () => document.visibilityState === "visible" && account.user && Date.now() - sync.checked > 60_000 && refresh();
    document.addEventListener("visibilitychange", again);
    setInterval(again, 3 * 60_000);
  }
}
