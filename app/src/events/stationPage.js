// The size of a station's printed page, for the overview: what its editor
// has, or the size it starts at when nothing has been changed yet.
import { CHALLENGES } from "../challenges.js";

const byId = new Map(CHALLENGES.map((c) => [c.id, c]));

/** { paper, landscape } for a station of this type with these settings, or null (the size follows a picture). */
export function pageOf(type, settings = {}) {
  const page = byId.get(type)?.page;
  if (!page) return null;
  return {
    paper: (!page.fixed && settings.paper) || page.paper,
    landscape: page.turns && typeof settings.landscape === "boolean" ? settings.landscape : !!page.landscape,
  };
}
