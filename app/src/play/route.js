// The route and its side branches: which stations are warm-ups, which
// station opens which, and what each is called (1, 2, 2א). Kept apart from
// gamelink.js, so any page can name stations without the game's builder.

/**
 * The warm-ups' places: stations marked warm-up (st.warmup), beside the
 * route, for a wait. None when every station is one (a route needs one).
 */
export function warmUps(stations) {
  const warm = stations.map((st, i) => (st.warmup ? i : -1)).filter((i) => i >= 0);
  return warm.length < stations.length ? warm : [];
}

/** The last station on the route before i, or -1 (the start): its answer opens a main station i. */
export function keyStation(warm, i) {
  for (let j = i - 1; j >= 0; j--) if (!warm.includes(j)) return j;
  return -1;
}

/** The next station on the route after i, or -1 (the end). */
export function nextOnRoute(n, warm, i) {
  for (let j = i + 1; j < n; j++) if (!warm.includes(j)) return j;
  return -1;
}

/**
 * The main station a warm-up goes with: the one above it in the list (the
 * first, for warm-ups at the top). It opens together with that station, for
 * the time spent waiting there.
 */
export function ownerOf(n, warm, i) {
  const before = keyStation(warm, i);
  return before >= 0 ? before : nextOnRoute(n, warm, i);
}

/** The station whose answer opens station i (a warm-up: its main station's lock), or -1 (the start). */
export function openerOf(n, warm, i) {
  return keyStation(warm, warm.includes(i) ? ownerOf(n, warm, i) : i);
}

const LETTERS = { he: "אבגדהוזחטיכלמנסעפצקרשת", en: "abcdefghijklmnopqrstuvwxyz" };

/**
 * What each station is called: main stations 1, 2, 3 along the route, and
 * warm-ups after the station they go with, 2א 2ב (2a 2b in English).
 * warm: from warmUps(), or a game's meta.wu.
 */
export function stationLabels(n, warm = [], lang = "he") {
  const letters = LETTERS[lang] || LETTERS.en;
  const labels = new Array(n);
  let m = 0;
  for (let i = 0; i < n; i++) if (!warm.includes(i)) labels[i] = String(++m);
  const count = new Map();
  for (const i of warm) {
    const o = ownerOf(n, warm, i);
    const k = count.get(o) || 0;
    count.set(o, k + 1);
    labels[i] = `${labels[o] ?? ""}${letters[k % letters.length]}`;
  }
  return labels;
}

/** What an event's stations are called, in its game's language (else `lang`). */
export function eventLabels(event, lang = "he") {
  const list = event?.stations || [];
  return stationLabels(list.length, warmUps(list), (event?.page?.lang || lang) === "en" ? "en" : "he");
}
