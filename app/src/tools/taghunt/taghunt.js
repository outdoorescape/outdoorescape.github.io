// Tag hunt: a code in pieces. Each piece (one digit or letter of the code)
// waits in its own NFC tag, hidden somewhere, with a sign (🌲, 🪨, 💧…). The
// players' card shows the signs in the code's order, so the pieces found,
// put in that order, give the code. Without phones the same pieces are cards
// to hide.

export const MAX_PIECES = 8;
export const DEFAULT_MARKS = ["🌲", "🪨", "💧", "🚪", "🌸", "🦉", "⭐", "🔔"];

/** The signs typed, one per word (so an emoji of several characters stays whole). */
export const marksOf = (text) => String(text || "").split(/\s+/).filter(Boolean);

/**
 * The hunt's pieces: { pieces: [{ k, mark, value }], code, problems }.
 * code: its characters, in order, are the pieces (spaces dropped).
 */
export function planHunt({ code, marks }) {
  const chars = Array.from(String(code || "").replace(/\s+/g, "").toUpperCase());
  const typed = marksOf(marks);
  const problems = [];
  if (!chars.length) problems.push({ level: "error", code: "th-no-code" });
  if (chars.length > MAX_PIECES) problems.push({ level: "error", code: "th-too-long", max: MAX_PIECES });
  const used = chars.slice(0, MAX_PIECES);
  // A sign for each piece: the ones typed, then the defaults not taken.
  const spare = DEFAULT_MARKS.filter((m) => !typed.includes(m));
  const pieces = used.map((value, k) => ({ k, value, mark: typed[k] || spare.shift() || String(k + 1) }));
  const seen = new Set();
  for (const p of pieces) {
    if (seen.has(p.mark)) problems.push({ level: "error", code: "th-same-mark", mark: p.mark });
    seen.add(p.mark);
  }
  if (typed.length > used.length && used.length) problems.push({ level: "info", code: "th-extra-marks", n: typed.length - used.length });
  return { pieces, code: used.join(""), problems };
}

export const huntOk = (plan) => !plan.problems.some((p) => p.level === "error");
