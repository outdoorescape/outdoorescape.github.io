// Sun and shadow clues as a phone card: each clue's time, its little picture
// from the printed card (data-fig="sun-N" on SunCard's drawing, when the
// picture is shown), the way to walk, the steps and the notes, as on paper.
// The bearings and the sun's position stay out of it. See play/PhoneCard.vue.
import "./messages.js";
import { sheetLang, tIn } from "../../i18n.js";
import { parseLatLon } from "../route/geo.js";
import { formatTime } from "./solar.js";
import { planSun } from "./sun.js";

const NOTES = {
  he: ["עד העץ הבודד", "עד הסלע האדום", ""],
  en: ["to the lone tree", "to the red rock", ""],
  es: ["hasta el árbol solitario", "hasta la roca roja", ""],
};
const ltr = (text) => `\u2066${text}\u2069`;

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function sunCard(s, lang) {
  // The tool's defaults, for settings that were never changed.
  const date = s.date || today();
  const month = Number(date.slice(5, 7));
  const notes = NOTES[lang] || NOTES.he;
  const clues = s.clues || [
    { time: "09:30", mode: "bearing", bearing: "320", distance: "60", notes: notes[0] },
    { time: "10:00", mode: "bearing", bearing: "45", distance: "80", notes: notes[1] },
    { time: "10:30", mode: "bearing", bearing: "160", distance: "40", notes: notes[2] },
  ];
  const place = parseLatLon(s.place ?? "29.79, 34.99");
  const plan = planSun({
    lat: place ? place.lat : NaN,
    lon: place ? place.lon : NaN,
    date,
    utcOffset: s.utcOffset ?? (month >= 4 && month <= 10 ? 3 : 2),
    clues,
    stepCm: Math.max(1, parseFloat(s.stepCm) || 70),
  });
  if (plan.problems.some((p) => p.level === "error") || !plan.clues.length) return null;

  // The cards' language, worked out as the tool does.
  const title = String(s.title || "").trim();
  const text = [title, ...clues.map((c) => c.notes ?? "")].join(" ");
  const code = /[\u0590-\u05FF]/.test(text) ? "he" : /[A-Za-z]/.test(text) ? sheetLang(text, lang) : lang === "en" || lang === "es" ? lang : "he";
  const T = (key, params) => tIn(code, key, params);
  const on = (key, dflt) => (s[key] == null ? dflt : !!s[key]);
  const showSteps = on("showSteps", true);
  const showMetres = on("showMetres", false);
  const showWindow = on("showWindow", false);
  const showPicture = on("showPicture", true);

  const blocks = [{ h: title || T("sun.sheet.title") }];
  plan.clues.forEach((clue, i) => {
    if (i) blocks.push({ hr: 1 });
    blocks.push({ p: `${T("sun.sheet.clue", { n: clue.n })} · ${T("sun.sheet.at", { time: ltr(clue.timeText) })}`, b: 1 });
    if (showPicture) blocks.push({ fig: `sun-${clue.n}` });
    const words = T(`sun.sheet.${clue.instruction.kind}`, clue.instruction);
    blocks.push({ p: code !== "he" ? words[0].toUpperCase() + words.slice(1) : words, b: 1 });
    const dist = [];
    if (showSteps && Number.isFinite(clue.steps)) dist.push(T("sun.sheet.steps", { n: clue.steps }));
    if (showMetres && Number.isFinite(clue.distance)) dist.push(T("sun.sheet.metres", { m: Math.round(clue.distance) }));
    if (dist.length) blocks.push({ p: dist.join(" · "), b: 1 });
    if (clue.notes) blocks.push({ p: clue.notes });
    if (showWindow && clue.window)
      blocks.push({ p: T("sun.sheet.window", { from: ltr(formatTime(clue.window.start)), to: ltr(formatTime(clue.window.end)) }) });
  });
  return { d: code === "he" ? "rtl" : "ltr", b: blocks };
}
