// Events kept in the account: each event saved there carries
// event.server = { user, version, saved }, where `saved` is the event's
// `updated` time when it was last saved. A change on this computer is saved a
// moment later; a change made elsewhere meanwhile (another computer, another
// tab) is caught by the version and left for the person to choose.
import { nextTick, reactive, watch } from "vue";
import { account, sessionEnded, updateUser } from "./account.js";
import { api } from "./api.js";
import { events, exportEvents, findEvent, importEvents } from "../events/events.js";

export const sync = reactive({
  busy: 0, // saves under way
  error: "", // the last failure's code, until a save works
  remote: [], // the account's list: [{ id, name, version, updated, size }]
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
// this computer needs to know.
function bundleOf(ev) {
  const { server, ...rest } = exportEvents([ev.id]).events[0];
  return rest;
}

/** Save one event to the account. force: over whatever version is there. */
export async function saveEvent(ev, { force = false } = {}) {
  if (!account.user) return false;
  const base = force ? ev.server?.conflict ?? ev.server?.version ?? 0 : ev.server?.user === account.user.id ? ev.server.version : 0;
  const stamp = ev.updated || Date.now();
  sync.busy++;
  try {
    const { version } = await api(`/events/${ev.id}`, { method: "PUT", body: { event: bundleOf(ev), version: base }, token: account.token });
    ev.server = { user: account.user.id, version, saved: stamp };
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
    // What the account may do (publish, for one) can change on the server.
    updateUser((await api("/me", { token: account.token })).user);
    sync.error = "";
  } catch (e) {
    failed(e);
  }
}

/** Bring an event from the account onto this computer (replacing the copy here). */
export async function bringHere(id) {
  const { version, event } = await api(`/events/${id}`, { token: account.token });
  importEvents([event], { replace: true });
  // The events list notes the change it sees; after that, this copy is
  // exactly the account's.
  await nextTick();
  const ev = findEvent(id);
  ev.updated ||= Date.now();
  ev.server = { user: account.user.id, version, saved: ev.updated };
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
}
