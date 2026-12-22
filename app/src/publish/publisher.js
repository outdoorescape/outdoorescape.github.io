// How this browser publishes: through the server, when signed in to an
// account that may publish (no token needed), or straight to GitHub with a
// token set up on the Publishing page. The same calls either way.
import { computed } from "vue";
import { account, sessionEnded } from "../account/account.js";
import { api, hasServer } from "../account/api.js";
import * as github from "./github.js";
import { token } from "./token.js";

export const VIA_SERVER = "server";

/** "server", a GitHub token, or "" when this browser can't publish. */
export const publisher = computed(() => (hasServer() && account.user?.canPublish ? VIA_SERVER : token.value));

async function server(path, opts) {
  try {
    return await api(path, { token: account.token, ...opts });
  } catch (e) {
    if (e.status === 401) sessionEnded();
    throw Object.assign(new Error(e.code), { code: e.code === "github" ? "server-github" : e.code, status: e.status });
  }
}

/** Write a game's files and its line in games.json. Returns the names that changed. */
export async function publishFiles(who, slug, files, entry, { remove = [], event = null } = {}) {
  if (who !== VIA_SERVER) return github.publishFiles(who, slug, files, entry, { remove });
  return (await server(`/games/${slug}`, { method: "PUT", body: { event, files, entry, remove } })).changed;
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
