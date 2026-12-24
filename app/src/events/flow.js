// Does the game hold together? Checks each station's place in the chain:
// that it has an answer or code, that the code fits its lock, that it opens
// something, and that no two stations open the same thing.

import { checkCode, HAS_CODE } from "../locks/locks.js";
import { parseLatLon } from "../locks/geo.js";
import { answersOf, answerTries, keyHolder, warmUps } from "../play/gamelink.js";

/** A station's lock type (older stations only had a digit count). */
export const lockTypeOf = (st) => st.lockType || (parseInt(st.lockDigits, 10) ? "digits" : "none");

const norm = (s) => String(s ?? "").trim().toLowerCase().replace(/\s+/g, " ");

/**
 * stations: the event's stations. empty: ids of stations whose tool has
 * nothing to print (a problem in the tool). messageOf(station): the message
 * its puzzle gives the players, when its tool has one. labels: what each
 * station is called in the messages (1, 2, 2א), by place in the list unless given.
 * untouched: ids of stations whose challenge was never changed, so it still
 * has its example content (on paper and on the phone).
 * Returns one { status: ok|warn|error, issues: [{ level, code, ... }] } per station.
 */
export function checkFlow(stations, { empty = new Set(), untouched = new Set(), messageOf = () => "", labels = stations.map((_, i) => i + 1) } = {}) {
  const opens = new Map();
  stations.forEach((st, i) => {
    const key = norm(st.opens);
    if (key) opens.set(key, [...(opens.get(key) || []), labels[i]]);
  });
  // Warm-ups open nothing, and the route ends at its last main station.
  const warm = warmUps(stations);
  let last = stations.length - 1;
  while (last > 0 && warm.includes(last)) last--;
  return stations.map((st, i) => {
    const issues = [];
    if (empty.has(st.id)) issues.push({ level: "error", code: "flow-no-print" });
    else if (untouched.has(st.id)) issues.push({ level: "warn", code: "flow-example" });
    const code = String(st.code ?? "").replace(/\s+/g, "");
    const lock = lockTypeOf(st);
    const gps = lock === "gps";
    if (gps && !parseLatLon(st.place)) issues.push({ level: "error", code: "flow-gps-no-place" });
    // A GPS lock opens at a place and a key lock with its key: neither needs an answer.
    const message = String(messageOf(st) || "").trim();
    // With the puzzle's message on hand, so the studio can offer it as the
    // answer: it may be the answer, or a question that leads to it.
    if (!gps && lock !== "key" && !code && !norm(st.answer)) issues.push({ level: "warn", code: "flow-no-answer", ...(message ? { message } : {}) });
    if (HAS_CODE.has(lock) && !code) issues.push({ level: "warn", code: "flow-lock-no-code" });
    for (const x of checkCode(st.code, lock, st.lockDigits)) issues.push({ level: "error", ...x });
    // A key lock: its key waits in an earlier station's box, never behind its own lock.
    if (lock === "key") {
      const j = keyHolder(stations, st);
      if (j < 0) issues.push({ level: "warn", code: "flow-key-where" });
      else if (j >= i) issues.push({ level: "error", code: "flow-key-later", n: labels[j] });
    }
    if (message && !answerReached(message, st.answer)) issues.push({ level: "warn", code: "flow-answer-not-in-message", message, answer: st.answer });
    if (!norm(st.opens) && i < last && !warm.includes(i)) issues.push({ level: "warn", code: "flow-no-opens" });
    const same = opens.get(norm(st.opens));
    if (same && same.length > 1) issues.push({ level: "warn", code: "flow-same-opens", list: same.join(", ") });
    const status = issues.some((x) => x.level === "error") ? "error" : issues.length ? "warn" : "ok";
    return { status, issues };
  });
}

/**
 * Would players who type the puzzle's message (or a run of its words) give
 * the station's answer? True when there's no answer to check.
 */
export function answerReached(message, answer) {
  const answers = answersOf(answer);
  if (!answers.length) return true;
  const tries = new Set(answerTries(message, 400));
  return answers.some((a) => tries.has(a));
}
