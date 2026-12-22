// The phone game in a run (a live game, or a long-lived one): what this phone
// joined as, kept per game, and what it still has to tell the server.

const key = (gameId) => `outdoorescape.live.${gameId}`;

export function loadJoin(gameId, storage = localStorage) {
  try {
    return JSON.parse(storage.getItem(key(gameId))) || null;
  } catch {
    return null;
  }
}
export function saveJoin(gameId, join, storage = localStorage) {
  if (join) storage.setItem(key(gameId), JSON.stringify(join));
  else storage.removeItem(key(gameId));
}

/**
 * What the phone hasn't reported yet: stations opened and solved (their times)
 * and hints used, against `sent`, what the server already has.
 */
export function unsent(state, sent = {}) {
  const out = [];
  for (const [k, t] of Object.entries(state.times || {})) {
    const i = +k;
    if (t?.o && !sent[i]?.o) out.push({ i, w: "o", at: t.o });
    if (t?.s && !sent[i]?.s) out.push({ i, w: "s", at: t.s });
  }
  for (const [k, h] of Object.entries(state.hints || {})) if (h > (sent[k]?.h || 0)) out.push({ i: +k, w: "h", h });
  return out;
}

/** sent, with these events now on the server. */
export function markSent(sent, events) {
  const next = JSON.parse(JSON.stringify(sent || {}));
  for (const e of events) {
    const s = (next[e.i] ||= {});
    if (e.w === "h") s.h = Math.max(s.h || 0, e.h);
    else s[e.w] = e.at;
  }
  return next;
}

/** "1:05:09" or "12:30". */
export function clockText(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}
