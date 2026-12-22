// The Outdoor Escape server (a Cloudflare Worker). See app.js for its requests.
import { handle } from "./app.js";
import { sweepTries } from "./tries.js";

export default {
  fetch: (req, env) => handle(req, env),
  // Every few minutes: delete the try-outs whose time is up.
  scheduled: (event, env, ctx) => ctx.waitUntil(sweepTries(env, Date.now())),
};
