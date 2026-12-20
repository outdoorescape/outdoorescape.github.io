// Physical locks a station can have, and what codes fit them.
//   digits:     a combination lock with number wheels (0–9)
//   letters:    a word lock with letter wheels (A–Z)
//   directions: a directional lock: a sequence of ↑ ↓ ← → moves
//   keypad:     a push-button lock (digits pressed, usually each once)
//   key:        an ordinary key, found somewhere; no code
//   gps:        no physical lock: the phone game opens the station at a place
//   compass:    no physical lock: players face compass directions in order
//               with the phone (N, NE, E … as ↑ ↗ → …)
export const LOCK_TYPES = ["none", "digits", "letters", "directions", "keypad", "key", "gps", "compass"];
/** Locks that live only in the phone game. */
export const PHONE_LOCKS = new Set(["gps", "compass"]);
export const HAS_CODE = new Set(["digits", "letters", "directions", "keypad", "compass"]);
export const DEFAULT_LENGTH = { digits: 4, letters: 5, directions: 6, keypad: 4, compass: 4 };

export const ARROWS = ["↑", "→", "↓", "←"];
const ARROW_OF = { U: "↑", R: "→", D: "↓", L: "←", "^": "↑", ">": "→", v: "↓", V: "↓", "<": "←", "↑": "↑", "→": "→", "↓": "↓", "←": "←" };

// The compass's eight directions, clockwise from north, as arrows.
export const COMPASS = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"];
export const COMPASS_NAMES = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const COMPASS_TOKEN = /NE|NW|SE|SW|N|E|S|W|[↑↗→↘↓↙←↖]|[^\s,·-]/gi;

/** The code as the lock shows it: an array of symbols. */
export function symbols(code, type) {
  if (type === "compass")
    return (String(code ?? "").match(COMPASS_TOKEN) || []).map((tok) => {
      const k = COMPASS_NAMES.indexOf(tok.toUpperCase());
      return k >= 0 ? COMPASS[k] : tok;
    });
  const s = String(code ?? "").replace(/[\s,·-]+/g, "");
  if (type === "directions") return [...s].map((c) => ARROW_OF[c] || c);
  if (type === "letters") return [...s.toUpperCase()];
  return [...s];
}

/** Problems with a code for a lock: [{ code, ... }] (empty = fits). */
export function checkCode(code, type, length) {
  if (!HAS_CODE.has(type)) return [];
  const sym = symbols(code, type);
  if (!sym.length) return [];
  const out = [];
  const bad =
    type === "digits" || type === "keypad"
      ? sym.filter((c) => !/[0-9]/.test(c))
      : type === "letters"
        ? sym.filter((c) => !/[A-Z]/.test(c))
        : sym.filter((c) => !(type === "compass" ? COMPASS : ARROWS).includes(c));
  if (bad.length) out.push({ code: `lock-bad-${type}`, chars: [...new Set(bad)].join(" ") });
  const want = parseInt(length, 10);
  // A directional lock takes a sequence of any length; the others have fixed wheels or presses.
  if (want && sym.length !== want) out.push({ code: "lock-length", got: sym.length, want });
  if (type === "keypad" && new Set(sym).size !== sym.length) out.push({ code: "lock-keypad-repeat" });
  return out;
}

/** Codes compared the way the lock compares them. */
export const sameCode = (a, b, type) => symbols(a, type).join("") === symbols(b, type).join("");
