// The map with a route as a phone card: the title, the map with its route
// taken from the printed page, and the note under it. A route printed apart
// for transparency film, or a map cut into pieces, only works on paper: null.
// See play/PhoneCard.vue.
import "./messages.js";
import { SAMPLES as DEFAULTS } from "./defaults.js";

/** Why the phone shows the paper instead (for PhoneOption's note), or "". */
export function routeOnPaperOnly(s) {
  if (s.apart) return "apart";
  if ((parseInt(s.rows, 10) || 1) * (parseInt(s.cols, 10) || 1) > 1) return "cut";
  return "";
}

export function routeMapCard(s, lang) {
  if (routeOnPaperOnly(s)) return null;
  const points = (Array.isArray(s.points) ? s.points : []).filter((p) => p && Number.isFinite(+p.x) && Number.isFinite(+p.y));
  if (points.length < 2) return null;
  const def = DEFAULTS[lang] || DEFAULTS.en;
  const title = String(s.title ?? def.title).trim();
  const note = String(s.note ?? def.note).trim();
  const text = title + note;
  const rtl = text ? /[\u0590-\u05FF]/.test(text) : lang === "he";
  return {
    d: rtl ? "rtl" : "ltr",
    b: [...(title ? [{ h: title }] : []), { fig: "route" }, ...(note ? [{ p: note, b: 1 }] : [])],
  };
}
