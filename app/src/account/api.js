// Calling the server: JSON in and out. A failure throws an Error with the
// server's code (e.code), its HTTP status (e.status) and what else it said.
import { SERVER } from "./config.js";

// Tests point the calls elsewhere (the server's own code, in memory).
const how = { server: SERVER, fetcher: (...a) => fetch(...a) };
export const configure = (opts) => Object.assign(how, opts);
/** Where calls go, and how (for calls that aren't JSON, as photos). */
export const endpoint = () => how;
/** Is there a server to call? */
export const hasServer = () => !!how.server;

export async function api(path, { method = "GET", body, token, server = how.server, fetcher = how.fetcher } = {}) {
  let res;
  try {
    res = await fetcher(`${server}${path}`, {
      method,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw Object.assign(new Error("offline"), { code: "offline", status: 0 });
  }
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok) throw Object.assign(new Error(data.error || "server"), { code: data.error || "server", status: res.status, data });
  return data;
}
