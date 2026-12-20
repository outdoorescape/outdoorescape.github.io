// A published game's line in games.json: what the gallery shows, filters and
// sorts by. Nothing here gives away an answer.
import { CHALLENGES } from "../challenges.js";
import { lockTypeOf } from "../events/flow.js";
import { PHONE_LOCKS } from "../locks/locks.js";
import { pageDefaults } from "../events/gamepage.js";

const LEAD_MAX = 220;

/** A short plain-text summary: first paragraph, links dropped, cut at a word. */
export function shortLead(text, max = LEAD_MAX) {
  const first = String(text ?? "").split(/\n\s*\n/).map((p) => p.trim()).find(Boolean) || "";
  const plain = first.replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" ") > max * 0.6 ? cut.lastIndexOf(" ") : max).trim()}…`;
}

export function gameEntry(event) {
  const page = { ...pageDefaults(), ...event.page };
  const stations = event.stations || [];
  const kinds = [];
  for (const st of stations) {
    const c = CHALLENGES.find((x) => x.id === st.type);
    if (c && !kinds.some((k) => k.id === c.id)) kinds.push({ id: c.id, icon: c.icon, he: c.name.he, en: c.name.en });
  }
  // Physical locks only: the gallery filters on them (a GPS station has none).
  const locks = [...new Set(stations.map(lockTypeOf).filter((l) => l !== "none" && !PHONE_LOCKS.has(l)))];
  return {
    title: page.title || event.name || "",
    lang: page.lang,
    theme: page.theme,
    badge: page.badge || "",
    lead: shortLead(page.lead),
    stations: stations.length,
    icons: stations.slice(0, 12).map((st) => st.icon || CHALLENGES.find((x) => x.id === st.type)?.icon || "•"),
    kinds,
    locks,
    organisers: !!page.passphrase?.trim(),
  };
}
