// The route cards as one phone card: each leg's names, bearing, distance,
// the destination's coordinates (hidden digits as letters, with their
// clues), notes and pacing, a line between legs. The compass rose is a
// drawing: when it is the only bearing (the number not shown), there is no
// card and the phone shows the printed cards. See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { compassPoint, formatLatLon, maskDigits, planRoute, stepsFor } from "./geo.js";

export function routeCard(s, lang) {
  const showRose = s.showRose !== false;
  const showBearing = s.showBearing !== false;
  if (showRose && !showBearing) return null;
  const stepCm = Math.max(1, parseFloat(s.stepCm ?? 70) || 70);
  const declination = parseFloat(s.declination ?? 4.5) || 0;
  const plan = planRoute({ legs: s.legs || [], declination, stepCm });
  if (plan.problems.some((p) => p.level === "error")) return null;
  // Like the printed cards: the language the names and notes are written in.
  const content = [s.title, ...(s.legs || []).flatMap((l) => [l.from, l.to, l.notes])].join(" ");
  const code = /[\u0590-\u05FF]/.test(content) ? "he" : /[A-Za-z]/.test(content) ? "en" : lang === "en" ? "en" : "he";
  const T = (key, params) => tIn(code, key, params);
  const title = String(s.title || "").trim() || T("route.sheet.title");
  const magnetic = (s.bearingKind || "magnetic") === "magnetic";
  const showDistance = s.showDistance !== false;
  const showSteps = s.showSteps !== false;
  const showCoords = s.showCoords !== false;
  const chain = s.chain !== false;
  const showPacing = s.showPacing !== false;
  const blocks = [];
  plan.legs.forEach((leg, i) => {
    if (i) blocks.push({ hr: 1 });
    blocks.push({ h: `${title} · ${T("route.sheet.leg", { n: leg.n })}` });
    if (leg.from || leg.to) blocks.push({ p: [leg.from, leg.to].filter(Boolean).join(` ${T("route.sheet.arrow")} `), b: 1 });
    if (showBearing) {
      const bearing = magnetic ? leg.magnetic : leg.bearing;
      const point = compassPoint(bearing, code) + (code === "he" ? ` · ${compassPoint(bearing, "en")}` : "");
      const kind = T(magnetic ? "route.sheet.magnetic" : "route.sheet.true");
      blocks.push({ p: `${T("route.sheet.bearing")} (${kind}): \u2066${Math.round(bearing) % 360}°\u2069 ${point}` });
    }
    if (showDistance || showSteps) {
      const far = [];
      if (showSteps) far.push(T("route.sheet.steps", { n: leg.steps }));
      if (showDistance) far.push(T("route.sheet.metres", { m: Math.round(leg.distance) }));
      blocks.push({ p: `${T("route.sheet.distance")}: ${far.join(" · ")}` });
    }
    if (showCoords && leg.b) {
      // The hidden digits show as their letters only.
      const masked = maskDigits(formatLatLon(leg.b, s.coordFormat || "dd"), chain ? leg.hidden : []);
      blocks.push({ p: T("route.sheet.coords"), b: 1 });
      // Degrees and minutes are long: latitude and longitude on two lines, as on paper.
      const text = masked.parts.map((p) => p.letter || p.ch).join("");
      blocks.push({ c: s.coordFormat === "dm" ? text.replace(/ (?=[EW] )/, "\n") : text, ltr: 1 });
      if (masked.letters.length) blocks.push({ l: masked.letters.map((x) => `${x.letter} = ${leg.clues[x.ordinal] || "________"}`) });
    }
    if (leg.notes) blocks.push({ p: leg.notes });
    if (showPacing && showSteps) {
      const rows = [10, 50, 100].map((m) => T("route.sheet.pacingRow", { m, n: stepsFor(m, stepCm) }));
      blocks.push({ p: `${T("route.sheet.pacing", { cm: stepCm })}: ${rows.join(" · ")}` });
    }
  });
  return { d: code === "he" ? "rtl" : "ltr", b: blocks };
}
