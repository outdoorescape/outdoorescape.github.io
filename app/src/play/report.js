// A playtest's report: how long each station took on the phone, how many
// hints were opened and how many wrong answers were tried. The phone sends it
// to the organisers as a link to the studio, which keeps it with the game.
// Only numbers travel: no answers, nothing typed.

const MAX_STATIONS = 60;
const DAY = 24 * 3600;

/** The report from the phone game's progress. */
export function makeReport(state, now = Date.now()) {
  const n = Math.min(state.meta?.n || 0, MAX_STATIONS);
  // In a run, the clock starts when the team joined (as the server counts),
  // not when the game was first opened on this phone.
  const from = state.from || 0;
  const times = Object.fromEntries(Object.entries(state.times || {}).map(([i, t]) => [i, t?.o ? { ...t, o: Math.max(t.o, from) } : t || {}]));
  const s = Array.from({ length: n }, (_, i) => {
    const t = times[i] || {};
    const sec = t.o && t.s && t.s >= t.o ? Math.round((t.s - t.o) / 1000) : null;
    return [sec, state.hints?.[i] || 0, state.tries?.[i] || 0];
  });
  const opened = Object.values(times).map((t) => t.o).filter(Boolean);
  const solvedAt = Object.values(times).map((t) => t.s).filter(Boolean);
  const total = opened.length && solvedAt.length ? Math.round((Math.max(...solvedAt) - Math.min(...opened)) / 1000) : null;
  return { v: 1, g: state.meta?.id || "", t: state.meta?.t || "", at: now, total, s };
}

const toB64 = (text) => {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromB64 = (text) => {
  const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

export const encodeReport = (report) => toB64(JSON.stringify(report));

const count = (x, max) => (Number.isInteger(x) && x >= 0 && x <= max ? x : null);

/** A report from a link, checked number by number; null when it isn't one. */
export function decodeReport(text) {
  let r;
  try {
    r = JSON.parse(fromB64(String(text || "")));
  } catch {
    return null;
  }
  if (!r || r.v !== 1 || typeof r.g !== "string" || !/^[\w-]{1,40}$/.test(r.g) || !Array.isArray(r.s) || r.s.length > MAX_STATIONS) return null;
  const s = r.s.map((x) => (Array.isArray(x) ? [count(x[0], DAY), count(x[1], 99) ?? 0, count(x[2], 9999) ?? 0] : [null, 0, 0]));
  return {
    v: 1,
    g: r.g,
    t: typeof r.t === "string" ? r.t.slice(0, 120) : "",
    at: Number.isFinite(r.at) ? r.at : 0,
    total: count(r.total, 7 * DAY),
    s,
  };
}

const median = (list) => {
  const xs = list.filter((x) => x != null).sort((a, b) => a - b);
  if (!xs.length) return null;
  const m = Math.floor(xs.length / 2);
  return xs.length % 2 ? xs[m] : Math.round((xs[m - 1] + xs[m]) / 2);
};
const mean = (list) => (list.length ? Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10 : 0);

/**
 * Several playtests of a game with n stations, station by station: the median
 * time, the hints and wrong answers on average, and which station was slowest.
 */
export function summarize(playtests, n) {
  const list = Array.isArray(playtests) ? playtests : [];
  const stations = Array.from({ length: n }, (_, i) => {
    const rows = list.map((p) => p.s?.[i]).filter(Boolean);
    return { time: median(rows.map((r) => r[0])), hints: mean(rows.map((r) => r[1])), wrong: mean(rows.map((r) => r[2])) };
  });
  const times = stations.map((s) => s.time ?? -1);
  const slowest = list.length && Math.max(...times) > 0 ? times.indexOf(Math.max(...times)) : -1;
  // Much slower than the game's usual station (and over two minutes): worth
  // a look, perhaps another hint or an easier puzzle.
  const usual = median(stations.map((s) => s.time));
  const known = stations.filter((s) => s.time != null).length;
  const tooSlow = known >= 3 && usual ? stations.map((s, i) => (s.time != null && s.time > 120 && s.time > usual * 1.8 ? i : -1)).filter((i) => i >= 0) : [];
  return { count: list.length, total: median(list.map((p) => p.total)), stations, slowest, tooSlow };
}

/** How long, in words, rounded to five minutes: "כשעה ו־20 דקות", "about 1 h 20 min", "aprox. 1 h 20 min". */
export function duration(sec, lang = "he") {
  const all = Math.max(5, Math.round(sec / 300) * 5);
  const h = Math.floor(all / 60);
  const m = all % 60;
  if (lang === "es") return h ? `aprox. ${h} h${m ? ` ${m} min` : ""}` : `unos ${m} min`;
  if (lang !== "he") return `about ${h ? `${h} h` : ""}${h && m ? " " : ""}${m ? `${m} min` : ""}`;
  if (!h) return `כ־${m} דקות`;
  const hours = h === 1 ? "כשעה" : h === 2 ? "כשעתיים" : `כ־${h} שעות`;
  return m === 0 ? hours : m === 30 ? `${hours} וחצי` : m === 15 ? `${hours} ורבע` : `${hours} ו־${m} דקות`;
}

/** 75 seconds → "1:15"; an hour or more → "1:02:05". */
export function clock(sec) {
  if (sec == null) return "–";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = String(sec % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}
