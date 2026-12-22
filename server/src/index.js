// The Outdoor Escape server (a Cloudflare Worker). See app.js for its requests.
import { handle } from "./app.js";

export default {
  fetch: (req, env) => handle(req, env),
};
