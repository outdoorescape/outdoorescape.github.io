// The map with a route as a phone card: the title, the map with its route
// taken from the printed page, and the note under it. A route printed apart
// for transparency film, or a map cut into pieces, only works on paper: null.
// See play/PhoneCard.vue.
import "./messages.js";

const DEFAULTS = {
  he: { title: "המסלול", note: "צאו מהעיגול, עברו בנקודות לפי הסדר, ובמקום של ה־✗ מחכה לכם התיבה." },
  en: { title: "The route", note: "Start at the ring, pass the points in order, and the box waits for you at the ✗." },
};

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
  const def = DEFAULTS[lang === "en" ? "en" : "he"];
  const title = String(s.title ?? def.title).trim();
  const note = String(s.note ?? def.note).trim();
  const text = title + note;
  const rtl = text ? /[\u0590-\u05FF]/.test(text) : lang !== "en";
  return {
    d: rtl ? "rtl" : "ltr",
    b: [...(title ? [{ h: title }] : []), { fig: "route" }, ...(note ? [{ p: note, b: 1 }] : [])],
  };
}
