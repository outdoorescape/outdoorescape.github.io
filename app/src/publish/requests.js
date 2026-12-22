// Games this account sent for an admin's approval, and what became of them.
// An approved one is on the site: its event is marked published, as of when
// it was sent (so changes made since then still show as unpublished).
import { reactive } from "vue";
import { account } from "../account/account.js";
import { hasServer } from "../account/api.js";
import { findEvent } from "../events/events.js";
import { server } from "./publisher.js";

export const requests = reactive({ list: [], loaded: false });

/** The newest request sent for an event, if any. */
export const requestFor = (eventId) => requests.list.find((r) => r.event === eventId) || null;

function apply() {
  const seen = new Set();
  for (const r of requests.list) {
    if (seen.has(r.event)) continue; // newest first: only the latest counts
    seen.add(r.event);
    const ev = r.state === "approved" && findEvent(r.event);
    if (ev && (!ev.publish?.slug || (ev.publish.at || 0) < r.created)) ev.publish = { slug: r.slug, at: r.created };
  }
}

export async function loadRequests() {
  if (!hasServer() || !account.user) return;
  try {
    requests.list = (await server("/games/requests")).requests;
    requests.loaded = true;
    apply();
  } catch {
    // offline or signed out: keep what we had
  }
}

export function requestSent(request) {
  requests.list = [request, ...requests.list.filter((r) => !(r.event === request.event && r.state === "waiting"))];
}

export async function withdraw(request) {
  await server(`/games/requests/${request.id}`, { method: "DELETE" });
  request.state = "withdrawn";
}
