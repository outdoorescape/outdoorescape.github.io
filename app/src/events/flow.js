// Does the game hold together? Checks each station's place in the chain:
// that it has an answer or code, that the code fits its lock, that it opens
// something, and that no two stations open the same thing.

const norm = (s) => String(s ?? "").trim().toLowerCase().replace(/\s+/g, " ");

/**
 * stations: the event's stations. empty: ids of stations whose tool has
 * nothing to print (a problem in the tool).
 * Returns one { status: ok|warn|error, issues: [{ level, code, ... }] } per station.
 */
export function checkFlow(stations, { empty = new Set() } = {}) {
  const opens = new Map();
  stations.forEach((st, i) => {
    const key = norm(st.opens);
    if (key) opens.set(key, [...(opens.get(key) || []), i + 1]);
  });
  return stations.map((st, i) => {
    const issues = [];
    if (empty.has(st.id)) issues.push({ level: "error", code: "flow-no-print" });
    const code = String(st.code ?? "").replace(/\s+/g, "");
    if (!code && !norm(st.answer)) issues.push({ level: "warn", code: "flow-no-answer" });
    const digits = parseInt(st.lockDigits, 10);
    if (digits && code && code.length !== digits) issues.push({ level: "error", code: "flow-lock", got: code.length, want: digits });
    if (!norm(st.opens) && i < stations.length - 1) issues.push({ level: "warn", code: "flow-no-opens" });
    const same = opens.get(norm(st.opens));
    if (same && same.length > 1) issues.push({ level: "warn", code: "flow-same-opens", list: same.join(", ") });
    const status = issues.some((x) => x.level === "error") ? "error" : issues.length ? "warn" : "ok";
    return { status, issues };
  });
}
