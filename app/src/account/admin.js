// The admin page's calls to the server (see server/src/admin.js).
import { server } from "../publish/publisher.js";

export const listUsers = async () => (await server("/admin/users")).users;
/** change: { canPublish?, blocked?, admin? } → the user as it is now */
export const setUser = async (id, change) => (await server(`/admin/users/${id}`, { method: "PATCH", body: change })).user;
/** "waiting" (oldest first) or "done" (the last decisions, newest first) */
/** Every game left up for anyone passing by, newest first. */
export const listOpenRuns = async () => (await server("/admin/runs")).runs;
export const listRequests = async (state = "waiting") => (await server(`/admin/requests${state === "done" ? "?state=done" : ""}`)).requests;
/** → { request, files } */
export const getRequest = (id) => server(`/admin/requests/${id}`);
export const approve = (id) => server(`/admin/requests/${id}/approve`, { method: "POST" });
export const reject = (id, note) => server(`/admin/requests/${id}/reject`, { method: "POST", body: { note } });
