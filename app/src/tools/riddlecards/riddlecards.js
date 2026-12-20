// Turn-by-turn riddle cards: one short direction riddle per card, numbered
// "1/6, 2/6 …", each with an optional arrow or emoji and, for the game
// master, the answer (the landmark it leads to).

/** Arrows by compass direction: degrees clockwise from straight up. */
export const ARROWS = { n: 0, ne: 45, e: 90, se: 135, s: 180, sw: 225, w: 270, nw: 315 };

/** Emoji to choose from (desert and trail themed). */
export const EMOJI = ["🌵", "🐪", "☀️", "🌙", "⭐", "💧", "🌴", "🌳", "⛰️", "🪨", "🏜️", "🧭", "👣", "🦂", "🏺", "🔑", "🗝️", "⛺", "🔥", "🦅"];

/** What an icon setting means: { kind: "arrow", angle } | { kind: "emoji", char } | null. */
export function iconOf(value) {
  const v = String(value ?? "").trim();
  if (!v) return null;
  if (v in ARROWS) return { kind: "arrow", angle: ARROWS[v] };
  return { kind: "emoji", char: v };
}

/**
 * The cards to print: those with a riddle, numbered in order.
 * Returns { cards: [{ n, total, label, text, answer, icon }], problems }.
 */
export function planCards(list) {
  const problems = [];
  const kept = (Array.isArray(list) ? list : [])
    .map((c) => ({
      text: String(c?.text ?? "").trim().replace(/\s+/g, " "),
      answer: String(c?.answer ?? "").trim(),
      icon: iconOf(c?.icon),
    }))
    .filter((c) => c.text);
  const total = kept.length;
  const cards = kept.map((c, i) => ({ ...c, n: i + 1, total, label: `${i + 1}/${total}` }));
  if (!total) problems.push({ level: "error", code: "rc-no-cards" });
  const long = cards.filter((c) => [...c.text].length > 160).map((c) => c.n);
  if (long.length) problems.push({ level: "warning", code: "rc-long", cards: long.join(", ") });
  return { cards, problems };
}

/** Swap card i with its neighbour (dir -1 up, +1 down); returns a new list. */
export function moveCard(list, i, dir) {
  const j = i + dir;
  if (i < 0 || j < 0 || i >= list.length || j >= list.length) return list.slice();
  const out = list.slice();
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
