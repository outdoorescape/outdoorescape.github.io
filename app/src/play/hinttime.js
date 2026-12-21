// Hints by time: an event can hold its hints back until a team has spent a
// while on a station ("wait"), or open them by themselves ("auto").
// The rule travels in the game's meta as ha: { m: minutes, a: 1 for auto }.

/** The rule in the meta for the event's play settings, or undefined. */
export function hintRule(play = {}) {
  const mode = play.hintMode;
  if (mode !== "wait" && mode !== "auto") return undefined;
  const m = Math.min(60, Math.max(1, Math.round(Number(play.hintMinutes) || 5)));
  return mode === "auto" ? { m, a: 1 } : { m };
}

/** How many hints time has made due at a station that opened at `openedAt`. */
export function hintsDue(rule, openedAt, now, count) {
  if (!rule) return count;
  // An old save without the time it opened: don't hold the hints back.
  if (!openedAt) return count;
  return Math.min(count, Math.max(0, Math.floor((now - openedAt) / (rule.m * 60000))));
}

/** Whole minutes until the next hint is due (at least 1), or null when none waits. */
export function nextHintIn(rule, openedAt, now, shown, count) {
  if (!rule || !openedAt || shown >= count) return null;
  const at = openedAt + (shown + 1) * rule.m * 60000;
  return Math.min(rule.m * (shown + 1), Math.max(1, Math.ceil((at - now) / 60000)));
}
