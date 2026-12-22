// The Outdoor Escape server (a Cloudflare Worker). See app.js for its requests.
import { handle } from "./app.js";
import { sweepTries } from "./tries.js";
import { sweepPhotos } from "./photos.js";

export default {
  fetch: (req, env) => handle(req, env),
  // Every few minutes: delete the try-outs, and the photos, whose time is up.
  scheduled: (event, env, ctx) => ctx.waitUntil(Promise.all([sweepTries(env, Date.now()), sweepPhotos(env, Date.now())])),
};
