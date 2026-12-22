// Co-organisers and invites, and marking news as seen (see server/src/organisers.js).
import { account } from "./account.js";
import { api } from "./api.js";

const call = (path, opts = {}) => api(path, { token: account.token, ...opts });

/** → { owner, organisers: [{ email, name, picture, state: "invited" | "joined" }] } */
export const listOrganisers = (eventId) => call(`/events/${eventId}/organisers`);
export const invite = (eventId, email) => call(`/events/${eventId}/organisers`, { method: "POST", body: { email } });
export const removeOrganiser = (eventId, email) => call(`/events/${eventId}/organisers/${encodeURIComponent(email)}`, { method: "DELETE" });

/** Invites waiting for this account: [{ event, name, from: { name, email }, created }] */
export const listInvites = async () => (await call("/invites")).invites;
export const answerInvite = (eventId, accept) => call(`/invites/${eventId}/${accept ? "accept" : "decline"}`, { method: "POST" });

/** The decisions on my games so far have been seen. */
export async function newsSeen() {
  await call("/news/seen", { method: "POST" });
  if (account.user?.news) account.user.news.decided = 0;
}

/** How many things wait for this account's attention. */
export const newsCount = (user) => (user?.news ? (user.news.invites || 0) + (user.news.decided || 0) + (user.news.waiting || 0) : 0);
