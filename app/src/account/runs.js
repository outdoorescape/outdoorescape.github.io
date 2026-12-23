// Runs of a game, from the studio: start a live or long-lived one, watch it,
// and act on it (see server/src/runs.js).
import { api } from "./api.js";
import { account } from "./account.js";
import { releaseOf } from "../play/gamelink.js";
import { tryGameId } from "../play/trymode.js";

const as = () => ({ token: account.token });

/** Each station's organiser release code, by its place in the game. */
export function releaseCodes(event) {
  const codes = {};
  (event.stations || []).forEach((st, i) => {
    const code = releaseOf(st);
    if (code) codes[i] = code;
  });
  return codes;
}

export const startRun = (event, { kind, title, ends, game = event.play.id }) =>
  api("/runs", {
    method: "POST",
    ...as(),
    body: { event: event.id, game, kind, title, stations: event.stations.length, codes: releaseCodes(event), ends: ends || null },
  });
export const listRuns = async (eventId) => (await api(`/runs?event=${encodeURIComponent(eventId)}`, as())).runs;
export const getRun = (id) => api(`/runs/${id}`, as());
/** A run's funnel and days, in this computer's time zone (see the server's runs.js). */
export const getActivity = (id) => api(`/runs/${id}/activity?tz=${-new Date().getTimezoneOffset()}`, as());
export const changeRun = (id, change) => api(`/runs/${id}`, { method: "PATCH", ...as(), body: change });

/** A rehearsal: a live run of the studio's try-out of the game, not of the published game. */
export const isRehearsal = (run) => String(run?.game_id || "").startsWith(tryGameId(""));
export const REHEARSAL_HOURS = 12;

/** Where a team is: its station (0-based; n when done), since when, how many solved, its time so far. */
export function teamStatus(team, n, now) {
  const p = team.progress || {};
  let at = 0;
  while (at < n && p[at]?.s) at++;
  const since = at < n ? p[at]?.o || null : null;
  const end = team.done || now;
  return { at, since, solved: at, total: end - team.joined, done: !!team.done };
}

/** Teams in race order: most stations solved, then the earliest to get there. */
export function standings(teams, n, now) {
  return teams
    .map((t) => ({ ...t, status: teamStatus(t, n, now) }))
    .sort((a, b) => b.status.solved - a.status.solved || (a.status.done && b.status.done ? a.status.total - b.status.total : (a.progress[a.status.solved - 1]?.s || a.joined) - (b.progress[b.status.solved - 1]?.s || b.joined)));
}

/** A station that people stopped solving: far fewer solve it than the one before. */
export function stuckStations(stats) {
  return stats.map((s, i) => i > 0 && stats[i - 1].solved >= 4 && s.solved < stats[i - 1].solved * 0.5);
}
