// How this browser publishes: through the server when signed in, or
// straight to GitHub with a token set up on the Publishing page. The same
// calls either way.
//
// Through the server, an account an admin allowed publishes straight away;
// any other account sends the game for an admin's approval (requests.js).
import { computed } from "vue";
import { account, sessionEnded } from "../account/account.js";
import { api, hasServer } from "../account/api.js";
import * as github from "./github.js";
import { token } from "./token.js";

const GAME_FILES = ["game.json", "index.html", "organisers.html", "share.jpg"];
export const VIA_SERVER = "server";

/**
 * "server", a GitHub token, or "" when this browser can't publish. An account
 * that may publish comes first; one that may not still goes through the
 * server (for approval) unless this browser has a token of its own.
 */
export const publisher = computed(() => {
  const signedIn = hasServer() && !!account.user;
  if (signedIn && account.user.canPublish) return VIA_SERVER;
  return token.value || (signedIn ? VIA_SERVER : "");
});

/** Will publishing wait for an admin's approval? */
export const needsApproval = computed(() => publisher.value === VIA_SERVER && !account.user?.canPublish);

export async function server(path, opts) {
  try {
    return await api(path, { token: account.token, ...opts });
  } catch (e) {
    if (e.status === 401) sessionEnded();
    throw Object.assign(new Error(e.code), { code: e.code === "github" ? "server-github" : e.code, status: e.status, data: e.data });
  }
}

/**
 * Write a game's files and its line in games.json. Returns { changed } (the
 * names that changed on the site), or { waiting } (the request now waiting
 * for an admin). `replaces`: the game's old address, taken down once it's up.
 */
export async function publishFiles(who, slug, files, entry, { remove = [], event = null, replaces = null } = {}) {
  if (who !== VIA_SERVER) {
    const changed = await github.publishFiles(who, slug, files, entry, { remove });
    if (replaces && replaces !== slug) await github.unpublish(who, replaces, GAME_FILES);
    return { changed };
  }
  const out = await server(`/games/${slug}`, { method: "PUT", body: { event, files, entry, remove, replaces: replaces && replaces !== slug ? replaces : null } });
  return out.waiting ? { waiting: out.request } : { changed: out.changed };
}

/** Take a game off the site. */
export async function unpublish(who, slug, names) {
  if (who !== VIA_SERVER) return github.unpublish(who, slug, names);
  await server(`/games/${slug}`, { method: "DELETE" });
}

/** Put an earlier version back on the site. Returns the names that changed. */
export async function restoreVersion(who, slug, sha, entry) {
  if (who !== VIA_SERVER) return github.restoreVersion(who, slug, sha, entry);
  return (await server(`/games/${slug}/restore`, { method: "POST", body: { sha, entry } })).changed;
}
